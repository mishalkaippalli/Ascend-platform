import Razorpay from 'razorpay';

export function createRazorpayTestClient(): {
  client: Razorpay;
  keyId: string;
  keySecret: string;
} {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId?.startsWith('rzp_test_') || !keySecret) {
    throw new Error(
      'Razorpay test credentials are required. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
    );
  }

  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret,
  };
}

export function getRazorpayWebhookSecret(): string {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!secret?.trim()) {
    throw new Error('RAZORPAY_WEBHOOK_SECRET is required.');
  }

  return secret;
}
