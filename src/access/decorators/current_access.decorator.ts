import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { ActorAccess } from '../../common/types/auth.types';

/** The ActorAccess that PermissionsGuard resolved for this request. */
export const CurrentAccess = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActorAccess =>
    context.switchToHttp().getRequest().access,
);
