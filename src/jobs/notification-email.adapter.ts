import { Injectable, Logger } from '@nestjs/common';

export interface EmailResult {
  provider: 'development';
  deliveryStatus: 'SIMULATED';
  accepted: false;
}

@Injectable()
export class NotificationEmailAdapter {
  private readonly logger = new Logger(NotificationEmailAdapter.name);

  async send(input: { recipientEmail: string; subject: string; body: string }): Promise<EmailResult> {
    this.logger.log(
      `Development email transport invoked subject=${input.subject}; no real email provider is configured`,
    );
    return { provider: 'development', deliveryStatus: 'SIMULATED', accepted: false };
  }
}
