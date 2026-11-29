import { NextResponse } from 'next/server';
import { supabaseAdmin, STATEMENTS_BUCKET } from '@/lib/supabase';
import { extractText, parseCharges } from '@/lib/parser';
import { sendReportReady } from '@/lib/email';

export const runtime = 'nodejs';
export const maxDuration = 60;

class StepError extends Error {
  step: string;
  constructor(step: string, cause: unknown) {
    const msg = cause instanceof Error ? cause.message : typeof cause === 'object' && cause && 'message' in cause ? String((cause as { message: unknown }).message) : String(cause);
    super(msg);
    this.step = step;
  }
}

async function step<T>(name: string, fn: () => PromiseLike<T> | T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw new StepError(name, e);
  }
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const email = String(form.get('email') || '');
    const file = form.get('file');

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 });
    if (!(file instanceof File)) return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 });
    if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: 'File is larger than 10 MB.' }, { status: 400 });
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      return NextResponse.json({ error: 'Use a PDF, JPG, PNG, or WEBP file.' }, { status: 400 });
    }

    const statement = await step('1 create statement row (database tables)', async () => {
      const { data, error } = await supabaseAdmin.from('statements').insert({ email, status: 'processing' }).select('id').single();
      if (error || !data) throw error || new Error('Could not create statement.');
      return data;
    });

    const ext = file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1];
    const path = `${statement.id}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    await step('2 upload file (storage bucket)', async () => {
      const { error } = await supabaseAdmin.storage.from(STATEMENTS_BUCKET).upload(path, buffer, { contentType: file.type });
      if (error) throw error;
    });
    await supabaseAdmin.from('statements').update({ file_path: path }).eq('id', statement.id);

    const text = await step('3 read text from file', async () => {
      try {
        return await extractText(buffer, file.type);
      } catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        const head = buffer.subarray(0, 8).toString('latin1').replace(/[^\x20-\x7e]/g, '?');
        const tail = buffer.subarray(Math.max(0, buffer.length - 8)).toString('latin1').replace(/[^\x20-\x7e]/g, '?');
        throw new Error(`${m} [size=${buffer.length}, type=${file.type}, head=${head}, tail=${tail}]`);
      }
    });
    const charges = await step('4 find charges in text', () => parseCharges(text));

    if (charges.length) {
      await step('5 save charges (database)', async () => {
        const { error } = await supabaseAdmin.from('charges').insert(
          charges.map((c) => ({
            statement_id: statement.id,
            merchant: c.merchant,
            amount: c.amount,
            charge_date: c.chargeDate,
            recurring: c.recurring,
            next_charge_date: c.nextChargeDate,
            confidence: c.confidence,
          }))
        );
        if (error) throw error;
      });
    }

    await supabaseAdmin.from('statements').update({ status: 'ready' }).eq('id', statement.id);
    const base = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    try {
      await sendReportReady(email, `${base}/report/${statement.id}`);
    } catch (mailError) {
      console.error('Email failed (report still saved):', mailError);
    }
    return NextResponse.json({ id: statement.id });
  } catch (error) {
    console.error(error);
    const generic = 'Could not read that statement. Try a clearer PDF or photo.';
    if (process.env.NODE_ENV !== 'production' && error instanceof StepError) {
      return NextResponse.json({ error: `DEBUG - failed at step ${error.step}: ${error.message}` }, { status: 500 });
    }
    return NextResponse.json({ error: generic }, { status: 500 });
  }
}
