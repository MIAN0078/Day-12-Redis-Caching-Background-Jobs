import { Injectable } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const publicUserSelect = {
  id: true,
  email: true,
  displayName: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  userRoles: {
    select: {
      role: {
        select: {
          name: true,
          permissions: { select: { permission: { select: { name: true } } } },
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: publicUserSelect });
  }

  async createWithDefaultRole(data: { email: string; passwordHash: string; displayName?: string }) {
    return this.prisma.$transaction(async (transaction) => {
      const role = await transaction.role.findUnique({ where: { name: 'USER' } });
      if (!role) throw new Error('Seeded USER role is missing.');
      const user = await transaction.user.create({
        data: {
          email: data.email,
          passwordHash: data.passwordHash,
          displayName: data.displayName,
          userRoles: { create: { roleId: role.id } },
        },
        select: publicUserSelect,
      });
      return user;
    });
  }

  updateProfile(id: string, data: { displayName?: string | null }) {
    return this.prisma.user.update({
      where: { id },
      data,
      select: publicUserSelect,
    });
  }

  list() {
    return this.prisma.user.findMany({
      select: publicUserSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async ensureRole(userId: string, role: Role) {
    await this.prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId: role.id } },
      create: { userId, roleId: role.id },
      update: {},
    });
  }

  async replaceRoles(
    userId: string,
    roleNames: string[],
  ): Promise<
    | { status: 'notFound' }
    | { status: 'invalidRole' }
    | { status: 'lastAdmin' }
    | { status: 'updated'; user: NonNullable<Awaited<ReturnType<UserRepository['findById']>>> }
  > {
    return this.prisma.$transaction(
      async (transaction) => {
        const existing = await transaction.user.findUnique({
          where: { id: userId },
          select: { userRoles: { select: { role: { select: { name: true } } } } },
        });
        if (!existing) return { status: 'notFound' };

        const roles = await transaction.role.findMany({
          where: { name: { in: roleNames } },
          select: { id: true, name: true },
        });
        if (roles.length !== roleNames.length) return { status: 'invalidRole' };

        const hadAdmin = existing.userRoles.some(({ role }) => role.name === 'ADMIN');
        const keepsAdmin = roles.some((role) => role.name === 'ADMIN');
        if (hadAdmin && !keepsAdmin) {
          const adminCount = await transaction.userRole.count({
            where: { role: { name: 'ADMIN' } },
          });
          if (adminCount <= 1) return { status: 'lastAdmin' };
        }

        await transaction.userRole.deleteMany({ where: { userId } });
        await transaction.userRole.createMany({
          data: roles.map((role) => ({ userId, roleId: role.id })),
        });
        await transaction.refreshTokenSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        const user = await transaction.user.findUniqueOrThrow({
          where: { id: userId },
          select: publicUserSelect,
        });
        return { status: 'updated', user };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
