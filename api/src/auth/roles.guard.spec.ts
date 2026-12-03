import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

const ctx = (user?: { role: string }) =>
  ({
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  afterEach(() => jest.restoreAllMocks());

  it('allows any authenticated user when no @Roles() is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(ctx({ role: 'MEMBER' }))).toBe(true);
  });

  it('allows a steward on a steward-only route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['STEWARD']);
    expect(guard.canActivate(ctx({ role: 'STEWARD' }))).toBe(true);
  });

  it('blocks a member on a steward-only route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['STEWARD']);
    expect(() => guard.canActivate(ctx({ role: 'MEMBER' }))).toThrow(ForbiddenException);
  });

  it('blocks when there is no user on the request', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['STEWARD']);
    expect(() => guard.canActivate(ctx(undefined))).toThrow(ForbiddenException);
  });
});
