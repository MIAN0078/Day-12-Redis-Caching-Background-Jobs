import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRepository } from './user.repository';

@Injectable()
export class UsersService {
  constructor(private readonly users: UserRepository) {}

  async getProfile(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found.');
    return this.toPublicUser(user);
  }

  async updateProfile(id: string, displayName?: string | null) {
    const user = await this.users.updateProfile(id, { displayName });
    return this.toPublicUser(user);
  }

  async list() {
    return (await this.users.list()).map((user) => this.toPublicUser(user));
  }

  async assignRoles(userId: string, roleNames: string[]) {
    const result = await this.users.replaceRoles(userId, roleNames);
    if (result.status === 'notFound') throw new NotFoundException('User not found.');
    if (result.status === 'invalidRole')
      throw new BadRequestException('One or more roles are invalid.');
    if (result.status === 'lastAdmin') {
      throw new ConflictException('At least one system administrator must remain.');
    }
    return this.toPublicUser(result.user);
  }

  private toPublicUser(user: {
    id: string;
    email: string;
    displayName: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    userRoles: { role: { name: string; permissions: { permission: { name: string } }[] } }[];
  }) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      isActive: user.isActive,
      roles: user.userRoles.map(({ role }) => role.name),
      permissions: [
        ...new Set(
          user.userRoles.flatMap(({ role }) =>
            role.permissions.map(({ permission }) => permission.name),
          ),
        ),
      ],
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
