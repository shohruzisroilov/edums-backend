import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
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

const SALT_ROUNDS = 10;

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

  validate_token(token: string): SuperAdminTokenPayload {
    let decoded: SuperAdminTokenPayload;

    try {
      decoded = jwt.verify(token, getJwtSecret()) as SuperAdminTokenPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (decoded.type !== 'super_admin') {
      throw new UnauthorizedException('Invalid token type');
    }

    return decoded;
  }

  hash_password(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  async create_super_admin(phone_number: string, password: string): Promise<SuperAdminEntity> {
    const existing = await this.super_admin_repository.findOne({ where: { phone_number } });

    if (existing) {
      throw new ConflictException('Superadmin with this phone number already exists');
    }

    const super_admin = this.super_admin_repository.create({
      phone_number,
      password: await this.hash_password(password),
    });

    return this.super_admin_repository.save(super_admin);
  }

  async get_super_admin_by_id(id: string): Promise<SuperAdminEntity> {
    const super_admin = await this.super_admin_repository.findOne({ where: { id } });

    if (!super_admin) {
      throw new NotFoundException(`Superadmin with id ${id} not found`);
    }

    return super_admin;
  }
}
