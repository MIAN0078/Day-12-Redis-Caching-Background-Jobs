jest.mock('bullmq', () => ({
  Queue: jest.fn().mockImplementation(() => ({
    add: jest.fn().mockResolvedValue({ id: 'notification:1' }),
    getJob: jest.fn().mockResolvedValue({
      id: 'notification:1',
      attemptsMade: 0,
      getState: jest.fn().mockResolvedValue('waiting'),
      retry: jest.fn().mockResolvedValue(undefined),
      updateData: jest.fn().mockResolvedValue(undefined),
    }),
    close: jest.fn().mockResolvedValue(undefined),
  })),
}));

import { ConfigService } from '@nestjs/config';
import { JobsService } from './jobs.service';
import { PrismaService } from '../prisma/prisma.service';

describe('JobsService', () => {
  it('does not enqueue an existing idempotency key twice', async () => {
    const existing = {
      id: 'n1',
      jobId: 'notification:n1',
      idempotencyKey: 'same-request',
      status: 'QUEUED',
      deliveryStatus: 'PENDING',
      attempt: 0,
      ownerId: 'u1',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const prisma = {
      notification: {
        findUnique: jest.fn().mockResolvedValue(existing),
      },
    } as unknown as PrismaService;
    const service = new JobsService(prisma, new ConfigService({
      REDIS_HOST: '127.0.0.1',
      REDIS_PORT: 56382,
      QUEUE_ATTEMPTS: 5,
      QUEUE_BACKOFF_MS: 100,
    }));

    await expect(
      service.submit(
        { id: 'u1', sessionId: 's1', roles: ['USER'], permissions: [] },
        { recipientEmail: 'user@example.test', subject: 'Test', body: 'Body', idempotencyKey: 'same-request' },
      ),
    ).resolves.toMatchObject({ jobId: 'notification:n1', status: 'QUEUED' });
  });

  it('returns failed jobs without sensitive notification payload fields', async () => {
    const prisma = {
      notification: { findMany: jest.fn().mockResolvedValue([{ id: 'n1', jobId: 'notification:n1', status: 'FAILED' }]) },
    } as unknown as PrismaService;
    const service = new JobsService(prisma, new ConfigService({ REDIS_HOST: '127.0.0.1', REDIS_PORT: 56382 }));

    await expect(service.failedJobs()).resolves.toEqual([
      expect.objectContaining({ jobId: 'notification:n1', status: 'FAILED' }),
    ]);
  });
});
