import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard', () => {
  function canActivate(required: string[], granted: string[]): boolean {
    const guard = new PermissionsGuard({
      getAllAndOverride: jest.fn().mockReturnValue(required),
    } as unknown as Reflector);
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user: { permissions: granted } }),
      }),
    } as unknown as ExecutionContext;
    return guard.canActivate(context);
  }

  it('allows a request only when all required permissions are present', () => {
    expect(canActivate(['projects:create'], ['projects:create'])).toBe(true);
    expect(canActivate(['projects:create', 'projects:delete:any'], ['projects:create'])).toBe(
      false,
    );
  });

  it('does not restrict handlers without permission metadata', () => {
    expect(canActivate([], [])).toBe(true);
  });
});
