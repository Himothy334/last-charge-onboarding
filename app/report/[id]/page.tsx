import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function ReportPage({ params }: { params: { id: string } }) {
  const { data: statement } = await supabaseAdmin.from('statements').select('id').eq('id', params.id).eq('status', 'ready').single();
  if (!statement) notFound();

  const { data: charges, error } = await supabaseAdmin
    .from('charges')
    .select('id, merchant, amount, next_charge_date, recurring')
    .eq('statement_id', statement.id)
    .order('recurring', { ascending: false })
    .order('amount', { ascending: false });
  if (error) throw new Error('Could not load report charges.');

  const rows = charges || [];
  const recurringCount = rows.filter((charge) => charge.recurring).length;

  return (
    <main>
      <div className="small">Your free report</div>
      <h1>{recurringCount} likely recurring {recurringCount === 1 ? 'charge' : 'charges'}</h1>
      <p>Check these against your statement or merchant account. Dates are estimates, not confirmed billing dates.</p>
      {rows.length === 0 ? (
        <p>No transactions were recognized in this statement. That does not mean you have no subscriptions.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {rows.map((charge) => (
            <li key={charge.id} className="card" style={{ overflowWrap: 'anywhere' }}>
              <strong>{charge.merchant}</strong>
              <div>${Number(charge.amount).toFixed(2)} · {charge.recurring ? 'Likely recurring' : 'Review'}</div>
              {charge.next_charge_date && charge.recurring ? (
                <div className="small">Estimated next charge: <time dateTime={charge.next_charge_date}>{charge.next_charge_date}</time></div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
