import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  const originalPassword = process.env['APP_PASSWORD'];

  beforeEach(() => {
    process.env['APP_PASSWORD'] = 'correct horse';
    service = new AuthService(new JwtService({ secret: 'test-secret' }));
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

  describe('token round-trip', () => {
    it('verifies a token it issued', () => {
      expect(service.verifyToken(service.issueToken())).toBe(true);
    });

    it('rejects a missing token', () => {
      expect(service.verifyToken(undefined)).toBe(false);
    });

    it('rejects a tampered / foreign token', () => {
      const foreign = new JwtService({ secret: 'other-secret' }).sign({
        sub: 'owner',
      });
      expect(service.verifyToken(foreign)).toBe(false);
      expect(service.verifyToken('garbage')).toBe(false);
    });
  });
});
