import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import Stripe from 'stripe';

// Section 6.4: Stripe test mode only. Any test key type is allowed (secret sk_test_, restricted
// rk_test_, ...), and anything that looks like a live key is always refused.
export function isStripeTestKey(key: string): boolean {
  return key.includes('_test_') && !key.includes('_live_');
}

@Injectable()
export class StripeService {
  private client?: Stripe;

  // Created on first use, so the backend still starts for teammates without a Stripe key
  get stripe(): Stripe {
    if (this.client) return this.client;

    const key = process.env.STRIPE_SECRET_KEY ?? '';
    if (!isStripeTestKey(key)) {
      throw new ServiceUnavailableException(
        'Payments are not configured: STRIPE_SECRET_KEY must be a Stripe test-mode key (containing "_test_")',
      );
    }
    this.client = new Stripe(key);
    return this.client;
  }

  constructWebhookEvent(rawBody: Buffer, signature: string): Stripe.Event {
    const secret = process.env.STRIPE_WEBHOOK_SECRET ?? '';
    if (!secret.startsWith('whsec_')) {
      throw new ServiceUnavailableException('STRIPE_WEBHOOK_SECRET is not configured');
    }
    return this.stripe.webhooks.constructEvent(rawBody, signature, secret);
  }
}
