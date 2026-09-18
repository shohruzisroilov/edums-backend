import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { getJwtSecret } from '../../config/env.config';
import { SuperAdminTokenPayload } from '../dtos/super_admin.dto';

@Injectable()
export class SuperAdminAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const auth_header: string | undefined = request.headers.authorization;

    if (!auth_header || !auth_header.startsWith('Bearer ')) {
      throw new UnauthorizedException('No bearer token provided');
    }

    const token = auth_header.slice('Bearer '.length).trim();

    let decoded: SuperAdminTokenPayload;
    try {
      decoded = jwt.verify(token, getJwtSecret()) as SuperAdminTokenPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Kept outside the try/catch so it is not swallowed and reported as an
    // expiry problem.
    if (decoded.type !== 'super_admin') {
      throw new UnauthorizedException('Invalid token type');
    }

    request.user = decoded;
    return true;
  }
}
