import { isStripeTestKey } from './stripe.service';

describe('isStripeTestKey (section 6.4: test mode only)', () => {
  it.each(['sk_test_abc', 'rk_test_abc', 'rkcs_test_abc'])('accepts the test key %s', (key) => {
    expect(isStripeTestKey(key)).toBe(true);
  });

  it.each(['sk_live_abc', 'rk_live_abc', 'sk_live_x_test_y', '', 'whsec_abc'])('refuses %s', (key) => {
    expect(isStripeTestKey(key)).toBe(false);
  });
});
