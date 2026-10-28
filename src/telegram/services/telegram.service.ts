import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SmsSettingsService } from '../../sms/services/sms_settings.service';
import { decryptSecret } from '../../sms/utils/secret_box';
import { TelegramUserEntity } from '../entities/telegram_user.entity';

const TELEGRAM_API = 'https://api.telegram.org';
const REQUEST_TIMEOUT_MS = 15_000;
const POLLING_TIMEOUT_SECONDS = 20;

export interface TelegramFromUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
}

export interface TelegramContact {
  phone_number: string;
  first_name?: string;
  last_name?: string;
  user_id?: number;
}

export interface TelegramChat {
  id: number;
  type?: string;
  first_name?: string;
  last_name?: string;
  username?: string;
}

export interface TelegramMessage {
  message_id: number;
  chat?: TelegramChat;
  from?: TelegramFromUser;
  date?: number;
  text?: string;
  contact?: TelegramContact;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private is_polling = false;
  private abort_controller: AbortController | null = null;
  private retry_timeout: NodeJS.Timeout | null = null;
  private last_update_id = 0;

  constructor(
    @InjectRepository(TelegramUserEntity)
    private readonly telegram_user_repository: Repository<TelegramUserEntity>,
    private readonly sms_settings_service: SmsSettingsService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Start background polling after service initialization
    this.startPolling().catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Telegram polling startup error: ${msg}`);
    });
  }

  onModuleDestroy(): void {
    this.stopPolling();
  }

  /**
   * Stop active polling loop.
   */
  stopPolling(): void {
    this.is_polling = false;
    if (this.retry_timeout) {
      clearTimeout(this.retry_timeout);
      this.retry_timeout = null;
    }
    if (this.abort_controller) {
      this.abort_controller.abort();
      this.abort_controller = null;
    }
  }

  /**
   * Starts Telegram long-polling if a token is configured.
   */
  async startPolling(): Promise<void> {
    if (this.is_polling) {
      return;
    }

    if (this.retry_timeout) {
      clearTimeout(this.retry_timeout);
      this.retry_timeout = null;
    }

    const token = await this.getToken();
    if (!token) {
      this.logger.log('Telegram bot tokeni hali kiritilmagan. Polling kutilmoqda.');
      // Token kiritilmagan bo'lsa, har 30 soniyada tekshirib turamiz
      this.retry_timeout = setTimeout(() => {
        this.startPolling().catch(() => {});
      }, 30_000);
      return;
    }

    // Webhook ilgari sozlangan bo'lsa, deleteWebhook qilinmasa getUpdates 409 xato beradi
    await this.deleteWebhookSafe(token);

    this.is_polling = true;
    this.abort_controller = new AbortController();
    this.logger.log('Telegram bot long-polling muvaffaqiyatli ishga tushirildi.');
    this.pollLoop().catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Telegram polling loop failed: ${msg}`);
    });
  }

  private async deleteWebhookSafe(token: string): Promise<void> {
    try {
      const res = await fetch(
        `${TELEGRAM_API}/bot${token}/deleteWebhook?drop_pending_updates=false`,
        { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
      );
      if (res.ok) {
        this.logger.log('Telegram webhook ochirildi va long-polling ga otildi.');
      }
    } catch (e) {
      this.logger.warn(
        `Telegram deleteWebhook tekshiruvi: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  /**
   * Restart polling (e.g. after super admin updates bot token or toggles enabled).
   */
  async reload(): Promise<void> {
    this.stopPolling();
    // Allow brief grace period for previous abort
    await new Promise((resolve) => setTimeout(resolve, 500));
    await this.startPolling();
  }

  /**
   * Check if a phone number is registered/linked with the Telegram bot.
   */
  async isPhoneLinked(phone_number: string): Promise<boolean> {
    const normalized = this.normalizePhone(phone_number);
    const user = await this.telegram_user_repository.findOne({
      where: { phone_number: normalized, is_active: true },
    });
    return !!user;
  }

  /**
   * Get bot public details (username, bot name).
   */
  async getBotInfo(): Promise<{ username: string | null; is_active: boolean }> {
    const settings = await this.sms_settings_service.get();
    return {
      username: settings.telegram_bot_username ?? null,
      is_active: !!settings.telegram_bot_token_encrypted && settings.telegram_enabled,
    };
  }

  /**
   * Send a message to a registered phone number via Telegram bot.
   * Returns true if sent successfully, false if user is not linked or send failed.
   */
  async sendToPhone(phone_number: string, message: string): Promise<boolean> {
    const token = await this.getToken();
    if (!token) {
      return false;
    }

    const normalized = this.normalizePhone(phone_number);
    const user = await this.telegram_user_repository.findOne({
      where: { phone_number: normalized, is_active: true },
    });

    if (!user) {
      return false;
    }

    return this.sendToChat(user.chat_id, message);
  }

  /**
   * Send a message to a specific Telegram chat_id.
   */
  async sendToChat(chat_id: string | number, message: string): Promise<boolean> {
    const token = await this.getToken();
    if (!token) {
      return false;
    }

    try {
      const response = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id,
          text: message,
          parse_mode: 'HTML',
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.warn(`Telegram sendMessage HTTP ${response.status}: ${errorText}`);
        return false;
      }

      const resData = (await response.json()) as { ok: boolean; description?: string };
      if (!resData.ok) {
        this.logger.warn(`Telegram sendMessage error: ${resData.description}`);
        return false;
      }

      return true;
    } catch (err) {
      this.logger.warn(
        `Telegram sendMessage error: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  /**
   * Test Telegram connection by sending a test message.
   */
  async sendTestMessage(target: string): Promise<{ username: string | null }> {
    const token = await this.getToken();
    if (!token) {
      throw new BadRequestException('Telegram bot tokeni kiritilmagan');
    }

    const settings = await this.sms_settings_service.get();
    const testText =
      '<b>EDUMS Test Bildirishnomasi</b>\n\n' +
      'Telegram bot tizimga muvaffaqiyatli ulandi va xabarlarni jo‘natishga tayyor!';

    // Agar target chat_id (faqat sonlar) bo'lsa:
    if (/^\d+$/.test(target)) {
      const ok = await this.sendToChat(target, testText);
      if (!ok) {
        throw new BadRequestException('Chat ID ga test xabari yuborilmadi');
      }
    } else {
      // Aks holda telefon raqam
      const normalized = this.normalizePhone(target);
      const user = await this.telegram_user_repository.findOne({
        where: { phone_number: normalized },
      });

      if (!user) {
        throw new BadRequestException(
          `Ushbu telefon raqam (${normalized}) hali botga ulanmagan. Avval @${settings.telegram_bot_username || 'bot'} ga kirib /start bosing va telefon raqamingizni tasdiqlang.`,
        );
      }

      const ok = await this.sendToChat(user.chat_id, testText);
      if (!ok) {
        throw new BadRequestException('Telegram orqali xabar yuborib bo‘lmadi');
      }
    }

    return { username: settings.telegram_bot_username };
  }

  /**
   * Handle incoming updates from webhook or polling.
   */
  async handleUpdate(update: TelegramUpdate): Promise<void> {
    if (!update || !update.message) {
      return;
    }

    const message = update.message;
    const chatId = message.chat?.id;
    const fromUser = message.from;

    if (!chatId) return;

    // Contact sharing
    if (message.contact) {
      await this.handleContactReceived(chatId, message.contact, fromUser);
      return;
    }

    // Text messages
    const text = (message.text || '').trim();
    if (text.startsWith('/start')) {
      await this.handleStartCommand(chatId, fromUser, text);
      return;
    }

    if (text.startsWith('/help')) {
      await this.handleHelpCommand(chatId);
      return;
    }

    // For any other text, check if user is linked
    const existing = await this.telegram_user_repository.findOne({
      where: { chat_id: String(chatId) },
    });

    if (existing) {
      await this.sendToChat(
        chatId,
        `Sizning hisobingiz <b>${existing.phone_number}</b> raqamiga ulangan.\n` +
          `EDUMS tizimidan tasdiqlash kodlari va xabarnomalar shu yerga yuboriladi.`,
      );
    } else {
      await this.sendWelcomeWithContactRequest(
        chatId,
        fromUser?.first_name || 'Hurmatli foydalanuvchi',
      );
    }
  }

  private async handleStartCommand(
    chatId: number,
    fromUser?: TelegramFromUser,
    _text?: string,
  ): Promise<void> {
    const existing = await this.telegram_user_repository.findOne({
      where: { chat_id: String(chatId) },
    });

    if (existing) {
      await this.sendToChat(
        chatId,
        `Assalomu alaykum, <b>${existing.first_name || 'foydalanuvchi'}</b>!\n\n` +
          `Sizning profilingiz allaqachon <b>${existing.phone_number}</b> raqami bilan muvaffaqiyatli bog‘langan.\n` +
          `EDUMS tizimidan tasdiqlash kodlari va markaz xabarnomalari shu yerga yuboriladi.`,
      );
      return;
    }

    await this.sendWelcomeWithContactRequest(chatId, fromUser?.first_name || 'Foydalanuvchi');
  }

  private async sendWelcomeWithContactRequest(chatId: number, name: string): Promise<void> {
    const token = await this.getToken();
    if (!token) return;

    const welcomeText =
      `Assalomu alaykum, <b>${name}</b>!\n\n` +
      `<b>EDUMS ta'lim tizimining rasmiy botiga xush kelibsiz.</b>\n\n` +
      `Platformadan kirish kodlari, davomat va to‘lov bildirishnomalarini Telegram orqali qabul qilish uchun quyidagi tugma orqali telefon raqamingizni tasdiqlang:`;

    await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: welcomeText,
        parse_mode: 'HTML',
        reply_markup: {
          keyboard: [
            [
              {
                text: 'Telefon raqamni ulash',
                request_contact: true,
              },
            ],
          ],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  }

  private async handleHelpCommand(chatId: number): Promise<void> {
    const user = await this.telegram_user_repository.findOne({
      where: { chat_id: String(chatId) },
    });

    let text =
      `<b>EDUMS Telegram Bot Yordam</b>\n\n` +
      `Ushbu bot orqali siz:\n` +
      `• Ro‘yxatdan o‘tish va login uchun tasdiqlash kodlarini olishingiz\n` +
      `• Farzandingizning darsga kelgan/kelmaganlik xabarlarini ko‘rishingiz\n` +
      `• To‘lovlar va qarzdorlik eslatmalarini qabul qilishingiz mumkin.\n\n`;

    if (user) {
      text += `Holat: <b>Ulangan</b> (${user.phone_number})`;
    } else {
      text += `Holat: <b>Ulanmagan</b>. Bog‘lanish uchun «Telefon raqamni ulash» tugmasini bosing.`;
    }

    await this.sendToChat(chatId, text);
  }

  private async handleContactReceived(
    chatId: number,
    contact: TelegramContact,
    fromUser?: TelegramFromUser,
  ): Promise<void> {
    let phone = contact.phone_number || '';
    if (!phone) return;

    phone = this.normalizePhone(phone);

    // Save or update telegram user record
    let user = await this.telegram_user_repository.findOne({
      where: { phone_number: phone },
    });

    if (!user) {
      user = this.telegram_user_repository.create({
        phone_number: phone,
        chat_id: String(chatId),
        first_name: contact.first_name || fromUser?.first_name || null,
        last_name: contact.last_name || fromUser?.last_name || null,
        username: fromUser?.username || null,
        is_active: true,
      });
    } else {
      user.chat_id = String(chatId);
      user.first_name = contact.first_name || fromUser?.first_name || user.first_name;
      user.last_name = contact.last_name || fromUser?.last_name || user.last_name;
      user.username = fromUser?.username || user.username;
      user.is_active = true;
    }

    await this.telegram_user_repository.save(user);

    const token = await this.getToken();
    if (!token) return;

    const successMessage =
      `<b>Raqamingiz muvaffaqiyatli bog‘landi!</b>\n\n` +
      `Bog‘langan raqam: <b>${phone}</b>\n\n` +
      `Endi EDUMS tizimidagi tasdiqlash kodlari va o‘quv markaz xabarlari sizga Telegram orqali ham yetkaziladi.`;

    await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: successMessage,
        parse_mode: 'HTML',
        reply_markup: {
          remove_keyboard: true,
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    this.logger.log(`Telegram user linked: phone ${phone} -> chat_id ${chatId}`);
  }

  /**
   * Internal long-polling loop
   */
  private async pollLoop(): Promise<void> {
    while (this.is_polling) {
      try {
        const token = await this.getToken();
        if (!token) {
          await new Promise((r) => setTimeout(r, 5000));
          continue;
        }

        const url = `${TELEGRAM_API}/bot${token}/getUpdates?offset=${this.last_update_id + 1}&timeout=${POLLING_TIMEOUT_SECONDS}`;
        const res = await fetch(url, {
          signal: this.abort_controller?.signal,
        });

        if (!res.ok) {
          const errorBody = await res.text().catch(() => '');
          this.logger.warn(`Telegram getUpdates HTTP ${res.status}: ${errorBody}`);
          if (res.status === 409) {
            // Webhook mojarosi bo'lsa, deleteWebhook qilib qayta urinib ko'ramiz
            await this.deleteWebhookSafe(token);
          }
          await new Promise((r) => setTimeout(r, 4000));
          continue;
        }

        const data = (await res.json()) as {
          ok: boolean;
          result?: TelegramUpdate[];
        };

        if (data.ok && Array.isArray(data.result)) {
          for (const update of data.result) {
            this.last_update_id = Math.max(this.last_update_id, update.update_id);
            try {
              await this.handleUpdate(update);
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : String(err);
              this.logger.error(`Error processing update ${update.update_id}: ${msg}`);
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          break;
        }
        // Wait before retry on network error
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  }

  private normalizePhone(phone: string): string {
    let clean = phone.replace(/[^\d+]/g, '');
    if (!clean.startsWith('+')) {
      clean = '+' + clean;
    }
    return clean;
  }

  private async getToken(): Promise<string | null> {
    try {
      const settings = await this.sms_settings_service.get();
      if (!settings.telegram_bot_token_encrypted || settings.telegram_enabled === false) {
        return null;
      }
      return decryptSecret(settings.telegram_bot_token_encrypted);
    } catch {
      return null;
    }
  }
}
