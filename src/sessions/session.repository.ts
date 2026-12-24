import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    id: string;
    sessionId: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }) {
    return this.prisma.refreshTokenSession.create({ data });
  }

  findToken(id: string) {
    return this.prisma.refreshTokenSession.findUnique({ where: { id } });
  }

  async rotate(
    oldTokenId: string,
    newToken: { id: string; sessionId: string; userId: string; tokenHash: string; expiresAt: Date },
  ): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      const current = await transaction.refreshTokenSession.findFirst({
        where: {
          id: oldTokenId,
          revokedAt: null,
          replacedById: null,
          expiresAt: { gt: new Date() },
        },
      });
      if (!current) return false;
      await transaction.refreshTokenSession.create({ data: newToken });
      const result = await transaction.refreshTokenSession.updateMany({
        where: { id: oldTokenId, revokedAt: null, replacedById: null },
        data: { replacedById: newToken.id },
      });
      return result.count === 1;
    });
  }

  async revokeFamily(sessionId: string, userId: string, reuseDetected = false): Promise<void> {
    await this.prisma.refreshTokenSession.updateMany({
      where: { sessionId, userId, revokedAt: null },
      data: {
        revokedAt: new Date(),
        ...(reuseDetected ? { reuseDetectedAt: new Date() } : {}),
      },
    });
  }

  async revokeAll(userId: string): Promise<void> {
    await this.prisma.refreshTokenSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  isFamilyActive(sessionId: string, userId: string): Promise<boolean> {
    return this.prisma.refreshTokenSession
      .findFirst({
        where: {
          sessionId,
          userId,
          revokedAt: null,
          replacedById: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      })
      .then(Boolean);
  }

  async listForUser(userId: string) {
    const sessions = await this.prisma.refreshTokenSession.findMany({
      where: { userId, replacedById: null },
      select: { sessionId: true, createdAt: true, expiresAt: true, revokedAt: true },
      orderBy: { createdAt: 'desc' },
    });
    const unique = new Map(
      sessions.map((session) => [
        session.sessionId,
        {
          id: session.sessionId,
          createdAt: session.createdAt,
          expiresAt: session.expiresAt,
          revokedAt: session.revokedAt,
        },
      ]),
    );
    return [...unique.values()];
  }

  async revokeOneSession(sessionId: string, userId: string): Promise<boolean> {
    const result = await this.prisma.refreshTokenSession.updateMany({
      where: { sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count > 0;
  }
}
