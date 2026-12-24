import { ConfigService } from '@nestjs/config';
import { CsrfService } from './csrf.service';

describe('CsrfService', () => {
  const service = new CsrfService({
    getOrThrow: jest.fn().mockReturnValue('refresh-secret-used-only-for-testing-123456'),
  } as unknown as ConfigService);

  it('accepts a signed CSRF value only when cookie and request header match', () => {
    const value = service.issue();
    expect(service.isValid(value, value)).toBe(true);
    expect(service.isValid(value, `${value}x`)).toBe(false);
    expect(service.isValid(undefined, value)).toBe(false);
  });

  it('rejects values whose signature was modified', () => {
    const value = service.issue();
    const [nonce, signature] = value.split('.');
    const tampered = `${nonce}.${signature.slice(0, -1)}x`;
    expect(service.isValid(tampered, tampered)).toBe(false);
  });
});
