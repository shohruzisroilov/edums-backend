import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { getJwtExpiresIn, getJwtSecret } from '../../config/env.config';
import { SuperAdminEntity } from '../entities/super_admin.entity';
import {
  SuperAdminLoginDto,
  SuperAdminLoginResponse,
  SuperAdminTokenPayload,
} from '../dtos/super_admin.dto';

@Injectable()
export class SuperAdminService {
  constructor(
    @InjectRepository(SuperAdminEntity)
    private readonly super_admin_repository: Repository<SuperAdminEntity>,
  ) {}

  async login(login_dto: SuperAdminLoginDto): Promise<SuperAdminLoginResponse> {
    const { phone_number, password } = login_dto;

    const super_admin = await this.super_admin_repository.findOne({
      where: { phone_number },
    });

    if (!super_admin) {
      throw new UnauthorizedException('Invalid phone number or password');
    }

    if (!super_admin.is_active) {
      throw new UnauthorizedException('Superadmin account is inactive');
    }

    const is_password_valid = await bcrypt.compare(password, super_admin.password);

    if (!is_password_valid) {
      throw new UnauthorizedException('Invalid phone number or password');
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
