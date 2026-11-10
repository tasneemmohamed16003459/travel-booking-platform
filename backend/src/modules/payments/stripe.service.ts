import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import Stripe from 'stripe';

@Injectable()
export class StripeService {
  private client?: Stripe;

  // Created on first use, so the backend still starts for teammates without a Stripe key
  get stripe(): Stripe {
    if (this.client) return this.client;

    const key = process.env.STRIPE_SECRET_KEY ?? '';
    // Section 6.4: Stripe test mode only, so a live key is refused
    if (!key.startsWith('sk_test_')) {
      throw new ServiceUnavailableException(
        'Payments are not configured: STRIPE_SECRET_KEY must be a Stripe test-mode key (sk_test_...)',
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
