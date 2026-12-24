import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class CsrfService {
  constructor(private readonly config: ConfigService) {}

  issue(): string {
    const nonce = randomBytes(32).toString('base64url');
    return `${nonce}.${this.signature(nonce)}`;
  }

  isValid(cookieValue?: string, headerValue?: string): boolean {
    if (!cookieValue || !headerValue || cookieValue !== headerValue) return false;
    const [nonce, signature, extra] = cookieValue.split('.');
    if (!nonce || !signature || extra) return false;
    const expected = this.signature(nonce);
    const providedBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    return (
      providedBuffer.length === expectedBuffer.length &&
      timingSafeEqual(providedBuffer, expectedBuffer)
    );
  }

  private signature(nonce: string): string {
    return createHmac('sha256', this.config.getOrThrow<string>('JWT_REFRESH_SECRET'))
      .update(nonce)
      .digest('base64url');
  }
}
