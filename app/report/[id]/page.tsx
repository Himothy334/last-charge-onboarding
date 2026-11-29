import { notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export default async function ReportPage({ params }: { params: { id: string } }) {
  const { data: statement } = await supabaseAdmin.from('statements').select('*').eq('id', params.id).single();
  if (!statement) notFound();

  const { data: charges } = await supabaseAdmin
    .from('charges')
    .select('*')
    .eq('statement_id', params.id)
    .order('recurring', { ascending: false })
    .order('amount', { ascending: false });

  const rows = charges || [];
  const recurring = rows.filter((c) => c.recurring);

  return (
    <main>
      <div className="small">Your free report</div>
      <h1>We found {recurring.length} recurring charges.</h1>
      <p>Check each one before it renews. Automatic detection can miss or misread charges.</p>
      <div className="card">
        <table>
          <thead><tr><th>Merchant</th><th>Amount</th><th>Next charge</th><th>Type</th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>{c.merchant}</td>
                <td>${Number(c.amount).toFixed(2)}</td>
                <td>{c.next_charge_date || '-'}</td>
                <td>{c.recurring ? 'Recurring' : 'Review'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2>Get renewal alerts.</h2>
        <p>Warnings 7 days before each charge and a monthly statement reminder.</p>
        <form action="/api/checkout" method="post">
          <input type="hidden" name="statementId" value={params.id} />
          <input type="hidden" name="email" value={statement.email} />
          <button>Start watching - $9/month</button>
        </form>
      </div>
    </main>
  );
}
