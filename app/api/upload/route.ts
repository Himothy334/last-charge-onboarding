import { NextResponse } from 'next/server';
import { supabaseAdmin, STATEMENTS_BUCKET } from '@/lib/supabase';
import { extractText, parseCharges } from '@/lib/parser';
import { sendReportReady } from '@/lib/email';

export const runtime = 'nodejs';
export const maxDuration = 60;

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

    const { data: statement, error: createError } = await supabaseAdmin.from('statements').insert({ email, status: 'processing' }).select('id').single();
    if (createError || !statement) throw createError || new Error('Could not create statement.');

    const ext = file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1];
    const path = `${statement.id}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabaseAdmin.storage.from(STATEMENTS_BUCKET).upload(path, buffer, { contentType: file.type });
    if (uploadError) throw uploadError;
    await supabaseAdmin.from('statements').update({ file_path: path }).eq('id', statement.id);

    const charges = parseCharges(await extractText(buffer, file.type));
    if (charges.length) {
      await supabaseAdmin.from('charges').insert(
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
    }

    await supabaseAdmin.from('statements').update({ status: 'ready' }).eq('id', statement.id);
    const base = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;
    await sendReportReady(email, `${base}/report/${statement.id}`);
    return NextResponse.json({ id: statement.id });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Could not read that statement. Try a clearer PDF or photo.' }, { status: 500 });
  }
}
