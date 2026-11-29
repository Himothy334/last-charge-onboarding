import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';

export async function POST(req: Request) {
  const form = await req.formData();
  const statementId = String(form.get('statementId') || '');
  const email = String(form.get('email') || '');

  if (!statementId || !process.env.STRIPE_PRICE_ID) {
    return NextResponse.json({ error: 'Missing statement or price.' }, { status: 400 });
  }

  const base = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer_email: email || undefined,
    line_items: [{ price: process.env.STRIPE_PRICE_ID, quantity: 1 }],
    success_url: `${base}/report/${statementId}?paid=1`,
    cancel_url: `${base}/report/${statementId}`,
    metadata: { statementId },
  });

  if (!session.url) return NextResponse.json({ error: 'Could not create checkout.' }, { status: 500 });
  return NextResponse.redirect(session.url, 303);
}
