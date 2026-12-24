import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, ConnectionOptions } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { CreateNotificationDto } from './dto/create-notification.dto';

export interface NotificationJobPayload {
  notificationId: string;
  ownerId: string;
  recipientEmail: string;
  subject: string;
  body: string;
  idempotencyKey: string;
}

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);
  readonly queue: Queue<NotificationJobPayload>;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    const connection: ConnectionOptions = {
      host: config.get<string>('REDIS_HOST', '127.0.0.1'),
      port: config.get<number>('REDIS_PORT', 6379),
      password: config.get<string>('REDIS_PASSWORD') || undefined,
      maxRetriesPerRequest: null,
    };
    this.queue = new Queue<NotificationJobPayload>('notifications', { connection });
  }

  async submit(user: AuthenticatedUser, dto: CreateNotificationDto) {
    const idempotencyKey = dto.idempotencyKey ?? `notification:${randomUUID()}`;
    const existing = await this.prisma.notification.findUnique({ where: { idempotencyKey } });
    if (existing && existing.ownerId === user.id) {
      return this.safeStatus(existing);
    }
    if (existing) throw new NotFoundException('Notification not found.');

    const notificationId = randomUUID();
    const jobId = `notification-${notificationId}`;
    const payload: NotificationJobPayload = { notificationId, ownerId: user.id, ...dto, idempotencyKey };
    const attempts = Number(process.env.QUEUE_ATTEMPTS ?? 5);
    const backoffMs = Number(process.env.QUEUE_BACKOFF_MS ?? 1000);
    const notification = await this.prisma.notification.create({
      data: {
        id: notificationId,
        ownerId: user.id,
        jobId,
        idempotencyKey,
        recipientEmail: dto.recipientEmail,
        subject: dto.subject,
        body: dto.body,
      },
    });
    await this.queue.add('send-notification', payload, {
      jobId,
      attempts: Number.isSafeInteger(attempts) ? attempts : 5,
      backoff: { type: 'exponential', delay: Number.isSafeInteger(backoffMs) ? backoffMs : 1000 },
      removeOnComplete: 1000,
      removeOnFail: false,
    });
    this.logger.log(`Notification job enqueued jobId=${jobId}`);
    return this.safeStatus(notification);
  }

  async getJobStatus(user: AuthenticatedUser, jobId: string) {
    const notification = await this.prisma.notification.findUnique({ where: { jobId } });
    if (!notification || notification.ownerId !== user.id) {
      throw new NotFoundException('Notification job not found.');
    }
    const job = await this.queue.getJob(jobId);
    return {
      ...this.safeStatus(notification),
      queueState: job ? await job.getState() : 'unknown',
      attemptsMade: job?.attemptsMade ?? notification.attempt,
    };
  }

  async failedJobs() {
    const failed = await this.prisma.notification.findMany({
      where: { status: 'FAILED' },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      select: {
        id: true,
        jobId: true,
        idempotencyKey: true,
        status: true,
        deliveryStatus: true,
        attempt: true,
        errorCode: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return failed;
  }

  async retryFailed(jobId: string) {
    const notification = await this.prisma.notification.findUnique({ where: { jobId } });
    if (!notification) throw new NotFoundException('Notification job not found.');
    if (notification.status !== 'FAILED') throw new NotFoundException('Only failed jobs can be retried.');
    const job = await this.queue.getJob(jobId);
    if (!job) throw new NotFoundException('BullMQ job not found.');
    await job.updateData({
      notificationId: notification.id,
      ownerId: notification.ownerId,
      recipientEmail: notification.recipientEmail,
      subject: notification.subject,
      body: notification.body,
      idempotencyKey: notification.idempotencyKey,
    });
    await job.retry();
    await this.prisma.notification.update({
      where: { id: notification.id },
      data: { status: 'QUEUED', deliveryStatus: 'PENDING', errorCode: null },
    });
    return { jobId, state: 'queued', retried: true };
  }

  async close(): Promise<void> {
    await this.queue.close();
  }

  private safeStatus(notification: {
    id: string;
    jobId: string;
    status: string;
    deliveryStatus: string;
    attempt: number;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: notification.id,
      jobId: notification.jobId,
      status: notification.status,
      deliveryStatus: notification.deliveryStatus,
      attempt: notification.attempt,
      createdAt: notification.createdAt,
      updatedAt: notification.updatedAt,
    };
  }
}
