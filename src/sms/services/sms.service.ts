import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { getSmsDriver } from '../../config/env.config';

const ESKIZ_API = 'https://notify.eskiz.uz/api';

/**
 * Sends SMS through Eskiz.uz, or — with SMS_DRIVER=console — only writes the
 * message to the log, so the project runs locally without an Eskiz account.
 *
 * Eskiz only delivers texts that match a template approved in its cabinet;
 * until then an account can send nothing but its fixed test message.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private eskiz_token: string | null = null;

  /** `phone_number` in the +998XXXXXXXXX form used everywhere else. */
  async send(phone_number: string, message: string): Promise<void> {
    if (getSmsDriver() === 'console') {
      this.logger.warn(`[SMS_DRIVER=console] ${phone_number}: ${message}`);
      return;
    }

    try {
      await this.sendViaEskiz(phone_number.replace(/^\+/, ''), message);
    } catch (error) {
      this.logger.error(
        `SMS to ${phone_number} failed`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException('SMS yuborib bolmadi, keyinroq urinib koring');
    }
  }

  private async sendViaEskiz(mobile_phone: string, message: string): Promise<void> {
    const body = JSON.stringify({
      mobile_phone,
      message,
      from: process.env.ESKIZ_FROM || '4546',
    });

    let response = await this.postToEskiz('/message/sms/send', body, await this.getEskizToken());

    // The token lives for 30 days; log in again once when it has expired.
    if (response.status === 401) {
      this.eskiz_token = null;
      response = await this.postToEskiz('/message/sms/send', body, await this.getEskizToken());
    }

    if (!response.ok) {
      throw new Error(`Eskiz answered ${response.status}: ${await response.text()}`);
    }
  }

  private async getEskizToken(): Promise<string> {
    if (this.eskiz_token) {
      return this.eskiz_token;
    }

    const email = process.env.ESKIZ_EMAIL;
    const password = process.env.ESKIZ_PASSWORD;

    if (!email || !password) {
      throw new Error('ESKIZ_EMAIL and ESKIZ_PASSWORD must be set when SMS_DRIVER=eskiz');
    }

    const response = await this.postToEskiz('/auth/login', JSON.stringify({ email, password }));

    if (!response.ok) {
      throw new Error(`Eskiz login failed with ${response.status}`);
    }

    const payload = (await response.json()) as { data?: { token?: string } };

    if (!payload.data?.token) {
      throw new Error('Eskiz login returned no token');
    }

    this.eskiz_token = payload.data.token;

    return this.eskiz_token;
  }

  private postToEskiz(path: string, body: string, token?: string): Promise<Response> {
    return fetch(`${ESKIZ_API}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body,
    });
  }
}
