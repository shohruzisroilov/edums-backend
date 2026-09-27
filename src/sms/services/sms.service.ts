import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { isProduction } from '../../config/env.config';
import { SmsSettingsEntity } from '../entities/sms_settings.entity';
import { decryptSecret } from '../utils/secret_box';
import { SmsSettingsService } from './sms_settings.service';

const ESKIZ_API = 'https://notify.eskiz.uz/api';

/** Sent by the test button: any code works, the template is what matters. */
const TEST_CODE = '1234';

/**
 * Until Eskiz is connected: in console mode this number signs up with a fixed
 * code and no SMS at all. Switching to Eskiz (or production) turns it off.
 */
export const TEST_PHONE_NUMBER = '+998000000000';
export const TEST_PHONE_CODE = '0000';


/**
 * Sends SMS through Eskiz.uz, or — in console mode — only writes the message
 * to the log, so the project runs locally without an Eskiz account. Which of
 * the two, and the Eskiz account itself, are set by the super admin
 * (SmsSettingsService).
 *
 * Eskiz only delivers texts that match a template approved in its cabinet;
 * until then an account can send nothing but its fixed test message.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private eskiz_token: string | null = null;
  /** Which credentials the cached token belongs to; a change forces a new login. */
  private eskiz_token_owner: string | null = null;

  constructor(private readonly settings_service: SmsSettingsService) {}

  /** The fixed code in console mode (0000), or for TEST_PHONE_NUMBER, or null when Eskiz driver in production. */
  async fixedCodeFor(phone_number: string): Promise<string | null> {
    if (phone_number === TEST_PHONE_NUMBER) {
      return TEST_PHONE_CODE;
    }

    if (isProduction()) {
      return null;
    }

    const settings = await this.settings_service.get();

    return settings.driver === 'console' ? TEST_PHONE_CODE : null;
  }

  /** `phone_number` in the +998XXXXXXXXX form used everywhere else. */
  async sendCode(phone_number: string, code: string): Promise<void> {
    const settings = await this.settings_service.get();

    try {
      await this.deliver(settings, phone_number, settings.template.replace('{code}', code));
    } catch (error) {
      this.logger.error(
        `SMS to ${phone_number} failed`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException('SMS yuborib bolmadi, keyinroq urinib koring');
    }
  }

  /**
   * Sends any text — the automatic reminders. Throws with the provider's
   * reason, so the caller can record why a message did not go out.
   */
  async sendMessage(phone_number: string, message: string): Promise<void> {
    await this.deliver(await this.settings_service.get(), phone_number, message);
  }

  /**
   * For the super admin checking the settings: unlike sendCode, the reason of
   * a failure is returned to them instead of a generic message.
   */
  async sendTest(phone_number: string): Promise<{ driver: SmsSettingsEntity['driver'] }> {
    const settings = await this.settings_service.get();

    try {
      await this.deliver(settings, phone_number, settings.template.replace('{code}', TEST_CODE));
    } catch (error) {
      throw new BadRequestException(error instanceof Error ? error.message : String(error));
    }

    return { driver: settings.driver };
  }

  private async deliver(
    settings: SmsSettingsEntity,
    phone_number: string,
    message: string,
  ): Promise<void> {
    if (settings.driver === 'console') {
      // Refused here too, not only on save: the row starts in console mode
      // and may still be in it when the server is switched to production.
      if (isProduction()) {
        throw new Error('Console SMS mode is not allowed in production');
      }
      this.logger.warn(`[SMS console] ${phone_number}: ${message}`);
      return;
    }

    await this.sendViaEskiz(settings, phone_number.replace(/^\+/, ''), message);
  }

  private async sendViaEskiz(
    settings: SmsSettingsEntity,
    mobile_phone: string,
    message: string,
  ): Promise<void> {
    const body = JSON.stringify({ mobile_phone, message, from: settings.eskiz_from });

    let response = await this.postToEskiz(
      '/message/sms/send',
      body,
      await this.getEskizToken(settings),
    );

    // The token lives for 30 days; log in again once when it has expired.
    if (response.status === 401) {
      this.eskiz_token = null;
      response = await this.postToEskiz(
        '/message/sms/send',
        body,
        await this.getEskizToken(settings),
      );
    }

    if (!response.ok) {
      throw new Error(`Eskiz answered ${response.status}: ${await response.text()}`);
    }
  }

  private async getEskizToken(settings: SmsSettingsEntity): Promise<string> {
    const { eskiz_email: email, eskiz_password_encrypted: stored_password } = settings;

    if (!email || !stored_password) {
      throw new Error('Eskiz email and password are not set in the SMS settings');
    }

    const owner = `${email}\n${stored_password}`;

    if (this.eskiz_token && this.eskiz_token_owner === owner) {
      return this.eskiz_token;
    }

    const response = await this.postToEskiz(
      '/auth/login',
      JSON.stringify({ email, password: decryptSecret(stored_password) }),
    );

    if (!response.ok) {
      throw new Error(`Eskiz login failed with ${response.status}: check the email and password`);
    }

    const payload = (await response.json()) as { data?: { token?: string } };

    if (!payload.data?.token) {
      throw new Error('Eskiz login returned no token');
    }

    this.eskiz_token = payload.data.token;
    this.eskiz_token_owner = owner;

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
