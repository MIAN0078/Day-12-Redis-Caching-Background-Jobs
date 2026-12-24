import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService as Database } from '../prisma/prisma.service';

const projectSelect = {
  id: true,
  name: true,
  description: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  members: {
    select: {
      user: { select: { id: true, displayName: true } },
    },
  },
} satisfies Prisma.ProjectSelect;

@Injectable()
export class ProjectsRepository {
  constructor(private readonly prisma: Database) {}

  create(ownerId: string, data: { name: string; description?: string }) {
    return this.prisma.$transaction((transaction) =>
      transaction.project.create({
        data: {
          ...data,
          ownerId,
          members: { create: { userId: ownerId } },
        },
        select: projectSelect,
      }),
    );
  }

  list(userId: string) {
    return this.prisma.project.findMany({
      where: { OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
      select: projectSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  listAll() {
    return this.prisma.project.findMany({
      select: projectSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: string) {
    return this.prisma.project.findUnique({ where: { id }, select: projectSelect });
  }

  update(id: string, data: { name?: string; description?: string | null }) {
    return this.prisma.project.update({ where: { id }, data, select: projectSelect });
  }

  delete(id: string) {
    return this.prisma.project.delete({ where: { id }, select: { id: true } });
  }

  async addMember(projectId: string, userId: string): Promise<void> {
    await this.prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      create: { projectId, userId },
      update: {},
    });
  }

  userExists(userId: string): Promise<boolean> {
    return this.prisma.user
      .findUnique({ where: { id: userId }, select: { id: true } })
      .then(Boolean);
  }
}
