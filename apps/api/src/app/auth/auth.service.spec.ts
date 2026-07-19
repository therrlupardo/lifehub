import { JwtService } from '@nestjs/jwt';
import { OwnerService } from '../user/owner.service';
import { AuthService } from './auth.service';

const OWNER_ID = 'owner-uuid';

function fakeOwnerService(): OwnerService {
  return { getOwnerId: () => OWNER_ID } as unknown as OwnerService;
}

describe('AuthService', () => {
  let service: AuthService;
  const originalPassword = process.env['APP_PASSWORD'];

  beforeEach(() => {
    process.env['APP_PASSWORD'] = 'correct horse';
    service = new AuthService(
      new JwtService({ secret: 'test-secret' }),
      fakeOwnerService(),
    );
  });

  afterEach(() => {
    if (originalPassword === undefined) {
      delete process.env['APP_PASSWORD'];
    } else {
      process.env['APP_PASSWORD'] = originalPassword;
    }
  });

  describe('validatePassword', () => {
    it('accepts the configured password', () => {
      expect(service.validatePassword('correct horse')).toBe(true);
    });

    it('rejects a wrong password', () => {
      expect(service.validatePassword('nope')).toBe(false);
    });

    it('rejects a password of the same length but different content', () => {
      expect(service.validatePassword('correct horsE')).toBe(false);
    });

    it('rejects undefined / empty input', () => {
      expect(service.validatePassword(undefined)).toBe(false);
      expect(service.validatePassword('')).toBe(false);
    });

    it('rejects everything when APP_PASSWORD is unset', () => {
      delete process.env['APP_PASSWORD'];
      expect(service.validatePassword('correct horse')).toBe(false);
    });
  });

  describe('issueToken', () => {
    it('signs a token whose sub is the real owner id', () => {
      const decoded = new JwtService({ secret: 'test-secret' }).decode(
        service.issueToken(),
      ) as { sub: string };
      expect(decoded.sub).toBe(OWNER_ID);
    });
  });

  describe('verifyToken', () => {
    it('returns the payload for a token it issued', () => {
      expect(service.verifyToken(service.issueToken())).toEqual({
        sub: OWNER_ID,
      });
    });

    it('returns null for a missing token', () => {
      expect(service.verifyToken(undefined)).toBeNull();
    });

    it('returns null for a tampered / foreign token', () => {
      const foreign = new JwtService({ secret: 'other-secret' }).sign({
        sub: 'owner',
      });
      expect(service.verifyToken(foreign)).toBeNull();
      expect(service.verifyToken('garbage')).toBeNull();
    });
  });
});
