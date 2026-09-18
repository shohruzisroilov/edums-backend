import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { AuthTokenPayload } from '../types/auth.types';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthTokenPayload =>
    context.switchToHttp().getRequest().user,
);
