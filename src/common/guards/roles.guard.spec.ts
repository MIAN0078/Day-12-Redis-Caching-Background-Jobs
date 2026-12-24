import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  function makeGuard(roles: string[]) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(roles),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const request = { user: { roles, permissions: [], id: 'user-id', sessionId: 'session-id' } };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { guard, context, request };
  }

  it('allows an authenticated user with the required role', () => {
    const { guard, context } = makeGuard(['ADMIN']);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('denies a user without the required role', () => {
    const { guard, context, request } = makeGuard(['ADMIN']);
    request.user.roles = ['USER'];
    expect(guard.canActivate(context)).toBe(false);
  });
});
