import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { getJwtSecret } from '../../config/env.config';
import { AuthTokenPayload } from '../types/auth.types';

/**
 * Accepts any valid token issued by this system, regardless of role. Use it
 * for endpoints that every authenticated actor may call (file uploads, for
 * example); use a role-specific guard where the role actually matters.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const auth_header: string | undefined = request.headers.authorization;

    if (!auth_header || !auth_header.startsWith('Bearer ')) {
      throw new UnauthorizedException('No bearer token provided');
    }

    try {
      request.user = jwt.verify(
        auth_header.slice('Bearer '.length).trim(),
        getJwtSecret(),
      ) as AuthTokenPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    return true;
  }
}
