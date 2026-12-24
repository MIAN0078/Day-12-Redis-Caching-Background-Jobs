import { Module } from '@nestjs/common';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { UserRepository } from './user.repository';
import { AdminUsersController } from './admin-users.controller';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController, AdminUsersController],
  providers: [UserRepository, UsersService, RolesGuard, PermissionsGuard],
  exports: [UserRepository, UsersService],
})
export class UsersModule {}
