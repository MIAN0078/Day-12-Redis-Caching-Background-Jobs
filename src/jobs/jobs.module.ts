import { Module, OnModuleDestroy } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { JobsController, AdminJobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { NotificationEmailAdapter } from './notification-email.adapter';
import { NotificationWorker } from './notification.worker';
import { RolesGuard } from '../common/guards/roles.guard';

@Module({
  imports: [PrismaModule],
  controllers: [JobsController, AdminJobsController],
  providers: [JobsService, NotificationEmailAdapter, NotificationWorker, RolesGuard],
})
export class JobsModule implements OnModuleDestroy {
  constructor(private readonly jobs: JobsService) {}

  async onModuleDestroy(): Promise<void> {
    await this.jobs.close();
  }
}
