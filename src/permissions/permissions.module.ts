import { Module } from '@nestjs/common';
import { PermissionsController } from './permissions.controller';
import { PermissionsRepository } from './permissions.repository';
import { PermissionsService } from './permissions.service';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RolesGuard } from '../common/guards/roles.guard';

@Module({
  controllers: [PermissionsController],
  providers: [PermissionsRepository, PermissionsService, PermissionsGuard, RolesGuard],
})
export class PermissionsModule {}
