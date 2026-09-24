import { SetMetadata } from '@nestjs/common';

export const ALLOW_WITHOUT_SUBSCRIPTION_KEY = 'allow_without_subscription';

/**
 * Keeps a route reachable after the education's subscription has run out.
 * Everything else answers 402 then; these are the few places an expired
 * education still needs — its own profile and the page where it pays.
 */
export const AllowWithoutSubscription = () => SetMetadata(ALLOW_WITHOUT_SUBSCRIPTION_KEY, true);
