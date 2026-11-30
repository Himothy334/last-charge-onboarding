import { NextResponse } from 'next/server';
import { supabaseAdmin, STATEMENTS_BUCKET } from '@/lib/supabase';
import { sendRenewalAlert } from '@/lib/email';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const in7 = new Date(now);
  in7.setDate(in7.getDate() + 7);

  const { data: expired } = await supabaseAdmin.from('statements').select('id,file_path').lt('delete_after', now.toISOString());
  let deleted = 0;
  for (const s of expired || []) {
    if (s.file_path) {
      const { error: removeError } = await supabaseAdmin.storage.from(STATEMENTS_BUCKET).remove([s.file_path]);
      if (removeError) continue;
    }
    const { error: deleteError } = await supabaseAdmin.from('statements').delete().eq('id', s.id);
    if (!deleteError) deleted++;
  }

  const { data: upcoming } = await supabaseAdmin
    .from('charges')
    .select('id,merchant,amount,next_charge_date,statements(email)')
    .eq('recurring', true)
    .gte('next_charge_date', now.toISOString().slice(0, 10))
    .lte('next_charge_date', in7.toISOString().slice(0, 10));

  let sent = 0;
  for (const c of (upcoming || []) as any[]) {
    const email = c.statements?.email;
    if (!email) continue;
    const { error } = await supabaseAdmin.from('email_events').insert({ email, event_type: 'renewal_alert', related_id: c.id });
    if (error) continue;
    await sendRenewalAlert(email, c.merchant, Number(c.amount), c.next_charge_date);
    sent++;
  }

  return NextResponse.json({ deleted, alerts: sent });
}
