import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { SmsCodePurpose } from '../../auth/entities/sms_code.entity';
import { isUzbekMobile } from '../../common/constants';
import { isProduction } from '../../config/env.config';
import { SmsSettingsEntity } from '../entities/sms_settings.entity';
import { decryptSecret } from '../utils/secret_box';
import { SmsSettingsService } from './sms_settings.service';

const ESKIZ_API = 'https://notify.eskiz.uz/api';
const DEVSMS_API = 'https://devsms.uz/api';

/**
 * How long one call to a provider may take. Without a limit a provider that
 * hangs holds the sign-up request open forever — and the scheduler's tick,
 * which then never finishes, so no reminder goes out until a restart.
 */
const PROVIDER_TIMEOUT_MS = 15_000;

/** Sent by the test button: any code works, the template is what matters. */
const TEST_CODE = '1234';

/**
 * Until Eskiz or DevSMS is connected: in console mode this number signs up with a fixed
 * code and no SMS at all. Switching to Eskiz/DevSMS (or production) turns it off.
 */
export const TEST_PHONE_NUMBER = '+998000000000';
export const TEST_PHONE_CODE = '0000';

/**
 * Sends SMS through DevSMS.uz, Eskiz.uz, or — in console mode — only writes the message
 * to the log, so the project runs locally without an SMS account. Which of
 * them, and the provider account itself, are set by the super admin
 * (SmsSettingsService).
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private eskiz_token: string | null = null;
  /** Which credentials the cached token belongs to; a change forces a new login. */
  private eskiz_token_owner: string | null = null;

  constructor(private readonly settings_service: SmsSettingsService) {}

  /**
   * In console mode, or for the designated test phone, returns the fixed code '0000'.
   * When connected to Eskiz or DevSMS, real phone numbers receive actual SMS.
   *
   * Never in production: the settings row starts in console mode, and a fixed
   * code there would let anyone reset any account's password with '0000'.
   * Production goes through sendCode, which refuses console mode.
   */
  async fixedCodeFor(phone_number: string): Promise<string | null> {
    if (isProduction()) {
      return null;
    }

    const settings = await this.settings_service.get();
    if (settings.driver === 'console' || phone_number === TEST_PHONE_NUMBER) {
      return TEST_PHONE_CODE;
    }
    return null;
  }

  /** `phone_number` in the +998XXXXXXXXX form used everywhere else. */
  async sendCode(phone_number: string, code: string, purpose?: SmsCodePurpose): Promise<void> {
    if (!isUzbekMobile(phone_number)) {
      throw new BadRequestException("SMS faqat O'zbekiston mobil raqamlariga yuborilishi mumkin");
    }

    const settings = await this.settings_service.get();

    try {
      if (settings.driver === 'devsms') {
        const templateType = purpose === 'password_reset' ? 2 : purpose === 'register' ? 3 : 1;
        await this.sendDevSmsOtp(settings, phone_number, code, templateType);
        return;
      }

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
      if (settings.driver === 'devsms') {
        await this.sendDevSmsOtp(settings, phone_number, TEST_CODE, 1);
      } else if (settings.driver === 'eskiz') {
        const templateMessage = settings.template.replace('{code}', TEST_CODE);
        try {
          await this.deliver(settings, phone_number, templateMessage);
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          if (msg.includes('Для теста можно использовать') || msg.includes('Bu Eskiz dan test')) {
            await this.deliver(settings, phone_number, 'Bu Eskiz dan test');
          } else {
            throw error;
          }
        }
      } else {
        await this.deliver(settings, phone_number, settings.template.replace('{code}', TEST_CODE));
      }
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
    if (!isUzbekMobile(phone_number)) {
      throw new BadRequestException("SMS faqat O'zbekiston mobil raqamlariga yuborilishi mumkin");
    }

    if (settings.driver === 'console') {
      // Refused here too, not only on save: the row starts in console mode
      // and may still be in it when the server is switched to production.
      if (isProduction()) {
        throw new Error('Console SMS mode is not allowed in production');
      }
      this.logger.warn(`[SMS console] ${phone_number}: ${message}`);
      return;
    }

    const cleanPhone = phone_number.replace(/^\+/, '');

    if (settings.driver === 'devsms') {
      await this.sendViaDevSms(settings, cleanPhone, message);
      return;
    }

    await this.sendViaEskiz(settings, cleanPhone, message);
  }

  private async sendDevSmsOtp(
    settings: SmsSettingsEntity,
    phone_number: string,
    code: string,
    template_type: number = 1,
  ): Promise<void> {
    if (!settings.devsms_token_encrypted) {
      throw new Error('DevSMS API tokeni SMS sozlamalarida kiritilmagan');
    }

    const token = decryptSecret(settings.devsms_token_encrypted);
    const cleanPhone = phone_number.replace(/^\+/, '');
    const cleanMessage = settings.template.replace('{code}', code);

    // 1-urinish: Agar foydalanuvchi DevSMS Sender (mobil ilova) ulagan bo'lsa,
    // toza matn bilan ("MyService tizimi:"siz) telefondan shablonsiz yuboriladi.
    if (await this.trySendViaDevSmsDevice(token, cleanPhone, cleanMessage)) {
      return;
    }

    // 2-urinish: Agar telefon ulanmagan bo'lsa, zaxiradagi universal OTP orqali jo'natiladi
    await this.sendDevSmsUniversalOtp(settings, phone_number, code, template_type);
  }

  /**
   * DevSMS Sender (the centre's own phone) — true when it took the message.
   * Not connected, refused or unreachable all mean "use the other route".
   */
  private async trySendViaDevSmsDevice(
    token: string,
    phone: string,
    message: string,
  ): Promise<boolean> {
    try {
      const response = await this.postToDevSms(token, { phone, type: 'device', message });
      if (!response.ok) {
        const errText = await response.text();
        this.logger.warn(`DevSMS device send HTTP ${response.status}: ${errText}`);
        return false;
      }

      const payload = (await response.json()) as { success?: boolean; error?: string };
      if (!payload.success) {
        this.logger.warn(`DevSMS device send failed: ${payload.error || JSON.stringify(payload)}`);
      }
      return payload.success === true;
    } catch (err) {
      this.logger.warn(`DevSMS device send error: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }

  /** Sends to DevSMS and turns a refusal into an error with its reason. */
  private async sendToDevSms(
    token: string,
    body: Record<string, unknown>,
    fallback_error: string,
  ): Promise<void> {
    const response = await this.postToDevSms(token, body);

    if (!response.ok) {
      throw new Error(`DevSMS server xatosi (${response.status}): ${await response.text()}`);
    }

    const payload = (await response.json()) as {
      success?: boolean;
      message?: string;
      error?: string;
    };

    if (payload.success === false) {
      throw new Error(payload.error || payload.message || fallback_error);
    }
  }

  private postToDevSms(token: string, body: Record<string, unknown>): Promise<Response> {
    return fetch(`${DEVSMS_API}/sms/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  }

  private async sendDevSmsUniversalOtp(
    settings: SmsSettingsEntity,
    phone_number: string,
    otp_code: string,
    template_type: number = 1,
  ): Promise<void> {
    if (!settings.devsms_token_encrypted) {
      throw new Error('DevSMS API tokeni SMS sozlamalarida kiritilmagan');
    }

    const token = decryptSecret(settings.devsms_token_encrypted);
    const cleanPhone = phone_number.replace(/^\+/, '');

    await this.sendToDevSms(
      token,
      {
        phone: cleanPhone,
        type: 'universal_otp',
        template_type,
        service_name: 'EDUMS',
        otp_code,
      },
      'DevSMS orqali OTP SMS yuborib bolmadi',
    );
  }

  private async sendViaDevSms(
    settings: SmsSettingsEntity,
    mobile_phone: string,
    message: string,
  ): Promise<void> {
    if (!settings.devsms_token_encrypted) {
      throw new Error('DevSMS API tokeni SMS sozlamalarida kiritilmagan');
    }

    const token = decryptSecret(settings.devsms_token_encrypted);
    const from = settings.devsms_from || '4546';

    // Avval bog'langan telefon orqali shablonsiz yuborishga harakat qilamiz
    if (await this.trySendViaDevSmsDevice(token, mobile_phone, message)) {
      return;
    }

    await this.sendToDevSms(
      token,
      { phone: mobile_phone, message, from },
      'DevSMS orqali SMS yuborib bolmadi',
    );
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
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  }
}
