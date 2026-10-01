import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { getJwtExpiresIn, getJwtSecret } from '../../config/env.config';
import { LoginAttemptsService } from '../../login_attempts/services/login_attempts.service';
import { SuperAdminEntity } from '../entities/super_admin.entity';
import {
  SuperAdminLoginDto,
  SuperAdminLoginResponse,
  SuperAdminTokenPayload,
} from '../dtos/super_admin.dto';

function normalizePhone(raw: string): string {
  const cleaned = raw.trim();
  if (cleaned.startsWith('+')) return cleaned;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 9) return `+998${digits}`;
  if (digits.length === 12 && digits.startsWith('998')) return `+${digits}`;
  return `+${digits}`;
}

@Injectable()
export class SuperAdminService {
  constructor(
    @InjectRepository(SuperAdminEntity)
    private readonly super_admin_repository: Repository<SuperAdminEntity>,
    private readonly login_attempts_service: LoginAttemptsService,
  ) {}

  async login(login_dto: SuperAdminLoginDto): Promise<SuperAdminLoginResponse> {
    const { phone_number, password } = login_dto;
    const normalized_phone = normalizePhone(phone_number);

    // Counted by the normalized number: keyed on the raw input, every other
    // spelling of the same phone ("90 123-45-67", "998901234567") would get
    // a fresh set of guesses and the lock would never hold.
    await this.login_attempts_service.assertNotLocked('super_admin', normalized_phone);

    const super_admin = await this.super_admin_repository.findOne({
      where: [{ phone_number }, { phone_number: normalized_phone }],
    });

    // The password is checked before the active flag, so that "inactive" is
    // only ever told to someone who already knows the password.
    if (!super_admin || !(await bcrypt.compare(password, super_admin.password))) {
      await this.login_attempts_service.recordFailure('super_admin', normalized_phone);
      throw new UnauthorizedException('Invalid phone number or password');
    }

    if (!super_admin.is_active) {
      throw new UnauthorizedException('Superadmin account is inactive');
    }

    await this.login_attempts_service.clear(normalized_phone);
    // /auth/login, tried first by the login page, counts the number as typed.
    if (phone_number !== normalized_phone) {
      await this.login_attempts_service.clear(phone_number);
    }

    const payload: SuperAdminTokenPayload = {
      id: super_admin.id,
      phone_number: super_admin.phone_number,
      type: 'super_admin',
    };

    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: getJwtExpiresIn() });

    return {
      success: true,
      token,
      super_admin: {
        id: super_admin.id,
        phone_number: super_admin.phone_number,
      },
    };
  }
}
