import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { extractText, parseCharges } from '@/lib/parser';
import { createReportToken, reportCookieName, REPORT_ACCESS_SECONDS } from '@/lib/report-access';

export const runtime = 'nodejs';
export const maxDuration = 60;

function safeDatabaseCode(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('code' in error)) return '';
  const code = error.code;
  return typeof code === 'string' && /^(?:[A-Z0-9]{5}|PGRST\d{3})$/.test(code) ? ` (${code})` : '';
}

export async function POST(req: Request) {
  let savedId: string | undefined;
  let stage = 'read-form';
  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0 || file.type !== 'application/pdf') {
      return NextResponse.json({ error: 'Choose a nonempty PDF statement.' }, { status: 400 });
    }
    if (file.size > 4_000_000) {
      return NextResponse.json({ error: 'Choose a PDF smaller than 4 MB.' }, { status: 413 });
    }

    const id = randomUUID();
    stage = 'sign-report';
    const token = createReportToken(id);
    let text: string;
    try {
      text = await extractText(Buffer.from(await file.arrayBuffer()), file.type);
    } catch {
      return NextResponse.json({ error: 'This PDF could not be read. Try a text-based, unlocked PDF.' }, { status: 422 });
    }
    stage = 'parse-charges';
    const charges = parseCharges(text);
    if (!charges.length) {
      return NextResponse.json({ error: 'No transactions were recognized. Try a different text-based PDF. This does not mean you have no subscriptions.' }, { status: 422 });
    }

    stage = 'db-insert-statement';
    const { error: createError } = await supabaseAdmin.from('statements').insert({ id, email: '', status: 'processing' });
    if (createError) throw createError;
    savedId = id;
    stage = 'db-insert-charges';
    const { error: chargesError } = await supabaseAdmin.from('charges').insert(charges.map((charge) => ({
      statement_id: id,
      merchant: charge.merchant,
      amount: charge.amount,
      charge_date: charge.chargeDate,
      recurring: charge.recurring,
      next_charge_date: charge.nextChargeDate,
      confidence: charge.confidence,
    })));
    if (chargesError) throw chargesError;
    stage = 'db-mark-ready';
    const { error: updateError } = await supabaseAdmin.from('statements').update({ status: 'ready' }).eq('id', id);
    if (updateError) throw updateError;

    stage = 'set-report-cookie';
    const response = NextResponse.json({ id }, { headers: { 'Cache-Control': 'no-store' } });
    response.cookies.set(reportCookieName(id), token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: `/report/${id}`,
      maxAge: REPORT_ACCESS_SECONDS,
    });
    return response;
  } catch (error) {
    const code = stage.startsWith('db-') ? safeDatabaseCode(error) : '';
    console.error(`Last Charge: report creation failed at ${stage}${code}`);
    if (savedId) {
      try {
        const { error } = await supabaseAdmin.from('statements').delete().eq('id', savedId);
        if (error) console.error('Last Charge: failed to clean up incomplete report');
      } catch {
        console.error('Last Charge: failed to clean up incomplete report');
      }
    }
    return NextResponse.json({ error: 'Could not save your report. Try again later.' }, { status: 500 });
  }
}
