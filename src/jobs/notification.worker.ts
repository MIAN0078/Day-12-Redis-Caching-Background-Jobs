import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationEmailAdapter } from './notification-email.adapter';
import { NotificationJobPayload } from './jobs.service';

@Injectable()
export class NotificationWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationWorker.name);
  private worker?: Worker<NotificationJobPayload>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly email: NotificationEmailAdapter,
  ) {}

  onModuleInit(): void {
    this.worker = new Worker<NotificationJobPayload>(
      'notifications',
      async (job: Job<NotificationJobPayload>) => this.process(job),
      {
        connection: {
          host: this.config.get<string>('REDIS_HOST', '127.0.0.1'),
          port: this.config.get<number>('REDIS_PORT', 6379),
          password: this.config.get<string>('REDIS_PASSWORD') || undefined,
          maxRetriesPerRequest: null,
        },
        concurrency: 5,
      },
    );
    this.worker.on('completed', (job) => this.logger.log(`Notification job completed jobId=${job.id}`));
    this.worker.on('failed', (job, error) => {
      if (job) {
        void this.prisma.notification
          .update({
            where: { id: job.data.notificationId },
            data: {
              status: 'FAILED',
              deliveryStatus: 'FAILED',
              attempt: job.attemptsMade,
              errorCode: 'NOTIFICATION_PROCESSING_FAILED',
            },
          })
          .catch((updateError: unknown) =>
            this.logger.warn(`Failed to persist job failure: ${(updateError as Error).message}`),
          );
      }
      this.logger.warn(`Notification job failed jobId=${job?.id ?? 'unknown'} error=${error.message}`);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(job: Job<NotificationJobPayload>): Promise<{ simulated: true }> {
    const payload = job.data;
    if (
      !payload.notificationId ||
      !payload.ownerId ||
      !payload.recipientEmail ||
      !payload.subject ||
      !payload.body ||
      !payload.idempotencyKey
    ) {
      throw new Error('Invalid notification job payload');
    }
    await this.prisma.notification.update({
      where: { id: payload.notificationId },
      data: { status: 'PROCESSING', attempt: job.attemptsMade + 1, errorCode: null },
    });
    try {
      await this.email.send(payload);
      await this.prisma.notification.update({
        where: { id: payload.notificationId },
        data: {
          status: 'COMPLETED',
          deliveryStatus: 'SIMULATED',
          attempt: job.attemptsMade + 1,
        },
      });
      return { simulated: true };
    } catch (error) {
      await this.prisma.notification.update({
        where: { id: payload.notificationId },
        data: {
          status: 'FAILED',
          deliveryStatus: 'FAILED',
          attempt: job.attemptsMade + 1,
          errorCode: 'EMAIL_ADAPTER_ERROR',
        },
      });
      throw error;
    }
  }
}
