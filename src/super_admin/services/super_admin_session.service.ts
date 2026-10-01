import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { issuedBeforePasswordChange } from '../../common/utils/tokens';
import { SuperAdminTokenPayload } from '../dtos/super_admin.dto';
import { SuperAdminEntity } from '../entities/super_admin.entity';

/**
 * A verified signature is not enough: the super admin behind the token may
 * have been removed by the seed (a new SUPERADMIN_PHONE_NUMBER), deactivated,
 * or had the password changed since the token was issued.
 */
@Injectable()
export class SuperAdminSessionService {
  constructor(
    @InjectRepository(SuperAdminEntity)
    private readonly super_admin_repository: Repository<SuperAdminEntity>,
  ) {}

  async assertUsable(payload: SuperAdminTokenPayload & { iat?: number }): Promise<void> {
    const super_admin = await this.super_admin_repository.findOne({ where: { id: payload.id } });

    if (
      !super_admin ||
      !super_admin.is_active ||
      issuedBeforePasswordChange(payload.iat, super_admin.password_changed_at)
    ) {
      throw new UnauthorizedException('Sessiya tugagan — qaytadan kiring');
    }
  }
}
