import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginatedResult, paginated } from '../../common/dtos/pagination.dto';
import { ActorAccess } from '../../common/types/auth.types';
import { PlatformSettingsService } from '../../platform_settings/services/platform_settings.service';
import { SubscriptionsService } from '../../subscriptions/services/subscriptions.service';
import { TariffsService } from '../../tariffs/services/tariffs.service';
import { BillingPeriod, YEAR_DAYS, yearlyPrice } from '../../tariffs/utils/yearly';
import { PaymentRequestEntity, PaymentRequestStatus } from '../entities/payment_request.entity';
import { BillingOverviewDto, ListPaymentRequestsDto } from '../dtos/billing.dto';

@Injectable()
export class BillingService {
  constructor(
    @InjectRepository(PaymentRequestEntity)
    private readonly request_repository: Repository<PaymentRequestEntity>,
    private readonly tariffs_service: TariffsService,
    private readonly subscriptions_service: SubscriptionsService,
    private readonly platform_settings_service: PlatformSettingsService,
  ) {}

  /* ── The education's side (/billing) ───────────────────────────────────── */

  async getOverview(access: ActorAccess): Promise<BillingOverviewDto> {
    const [subscription, tariffs, requests, history, settings] = await Promise.all([
      this.subscriptions_service.getStatus(access.education_id),
      this.tariffs_service.findActive(),
      this.request_repository.find({
        where: { education_id: access.education_id },
        order: { created_at: 'DESC' },
        take: 20,
      }),
      this.subscriptions_service.findHistory(access.education_id),
      this.platform_settings_service.get(),
    ]);

    return {
      subscription,
      tariffs,
      requests,
      history,
      payment_instructions: settings.payment_instructions,
    };
  }

  /**
   * Asks for a tariff. An education has at most one open request: choosing
   * another tariff replaces the previous one instead of piling them up for
   * the super admin to untangle.
   */
  async createRequest(
    access: ActorAccess,
    tariff_id: string,
    period: BillingPeriod = BillingPeriod.MONTH,
  ): Promise<PaymentRequestEntity> {
    const tariff = await this.tariffs_service.findPurchasable(tariff_id);

    // A year is priced and timed by the request itself, so the paid period
    // opened on approval is a full year whatever the tariff's own period is.
    const yearly = period === BillingPeriod.YEAR;
    const price = yearly ? yearlyPrice(tariff) : tariff.price;
    if (price === null) {
      throw new BadRequestException('Bu tarif yillik sotilmaydi');
    }

    await this.request_repository.update(
      { education_id: access.education_id, status: PaymentRequestStatus.PENDING },
      { status: PaymentRequestStatus.CANCELLED, reviewed_at: new Date() },
    );

    return this.request_repository.save(
      this.request_repository.create({
        education_id: access.education_id,
        tariff_id: tariff.id,
        tariff_name: tariff.name,
        price,
        duration_days: yearly ? YEAR_DAYS : tariff.duration_days,
        max_students: tariff.max_students,
        period,
        status: PaymentRequestStatus.PENDING,
        requested_by_id: access.user_id,
      }),
    );
  }

  async cancelRequest(access: ActorAccess, id: string): Promise<PaymentRequestEntity> {
    const request = await this.findPending(id, access.education_id);

    request.status = PaymentRequestStatus.CANCELLED;
    request.reviewed_at = new Date();

    return this.request_repository.save(request);
  }

  /* ── The super admin's side (/payment-requests) ────────────────────────── */

  async findAll(query: ListPaymentRequestsDto): Promise<PaginatedResult<PaymentRequestEntity>> {
    const [data, count] = await this.request_repository.findAndCount({
      where: query.status ? { status: query.status } : {},
      relations: { education: true },
      order: { created_at: 'DESC' },
      take: query.limit,
      skip: query.offset,
    });

    return paginated(data, count, query);
  }

  /**
   * The money has arrived: the request is closed and the paid period opened
   * in one transaction, so a crash between the two cannot leave a request
   * that is approved but grants nothing.
   */
  async approve(id: string): Promise<PaymentRequestEntity> {
    return this.request_repository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(PaymentRequestEntity);
      const request = await repository.findOne({
        where: { id },
        // Row lock: two clicks on "approve" must not open two periods.
        lock: { mode: 'pessimistic_write' },
      });

      if (!request) {
        throw new NotFoundException(`Payment request with id ${id} not found`);
      }
      if (request.status !== PaymentRequestStatus.PENDING) {
        throw new BadRequestException('Sorov allaqachon korib chiqilgan');
      }

      await this.subscriptions_service.addPaid(manager, request.education_id, {
        tariff_id: request.tariff_id,
        tariff_name: request.tariff_name,
        price: request.price,
        duration_days: request.duration_days,
        max_students: request.max_students,
      });

      request.status = PaymentRequestStatus.APPROVED;
      request.reviewed_at = new Date();

      return repository.save(request);
    });
  }

  async reject(id: string, note?: string): Promise<PaymentRequestEntity> {
    const request = await this.findPending(id);

    request.status = PaymentRequestStatus.REJECTED;
    request.note = note?.trim() || null;
    request.reviewed_at = new Date();

    return this.request_repository.save(request);
  }

  private async findPending(id: string, education_id?: string): Promise<PaymentRequestEntity> {
    const request = await this.request_repository.findOne({
      where: education_id ? { id, education_id } : { id },
    });

    if (!request) {
      throw new NotFoundException(`Payment request with id ${id} not found`);
    }
    if (request.status !== PaymentRequestStatus.PENDING) {
      throw new BadRequestException('Sorov allaqachon korib chiqilgan');
    }

    return request;
  }
}
