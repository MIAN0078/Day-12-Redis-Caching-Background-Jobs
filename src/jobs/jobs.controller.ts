import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../common/types/authenticated-user';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { JobsService } from './jobs.service';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller({ path: 'notifications', version: '1' })
@UseGuards(JwtAuthGuard)
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post()
  @ApiOperation({ summary: 'Submit a notification for asynchronous processing' })
  submit(@Req() request: Request & { user: AuthenticatedUser }, @Body() dto: CreateNotificationDto) {
    return this.jobs.submit(request.user, dto);
  }

  @Get('jobs/:jobId')
  @ApiOperation({ summary: 'Get notification job status owned by the authenticated user' })
  getStatus(
    @Req() request: Request & { user: AuthenticatedUser },
    @Param('jobId') jobId: string,
  ) {
    return this.jobs.getJobStatus(request.user, jobId);
  }
}

@ApiTags('admin jobs')
@ApiBearerAuth()
@Controller({ path: 'admin/jobs', version: '1' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get('failed')
  @ApiOperation({ summary: 'Inspect failed notification jobs without sensitive payloads' })
  failed() {
    return this.jobs.failedJobs();
  }

  @Post(':jobId/retry')
  @ApiOperation({ summary: 'Retry an authorized failed notification job' })
  retry(@Param('jobId') jobId: string) {
    return this.jobs.retryFailed(jobId);
  }
}
