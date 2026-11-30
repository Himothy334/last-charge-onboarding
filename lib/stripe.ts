import Stripe from 'stripe';

let client: Stripe | undefined;

function getClient() {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('Missing STRIPE_SECRET_KEY');
  client = new Stripe(key);
  return client;
}

export const stripe = {
  get checkout() { return getClient().checkout; },
  get webhooks() { return getClient().webhooks; },
  get subscriptions() { return getClient().subscriptions; },
};
