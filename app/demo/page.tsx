import Link from 'next/link';

export const metadata = {
  title: 'See a Sample Recurring Charge Report | Last Charge',
  description: 'See how Last Charge explains a recurring charge and where to verify it, using a fictional statement.',
};

const observations = [
  { date: '2026-09-04', label: 'September 4, 2026', amount: '$15.49' },
  { date: '2026-10-04', label: 'October 4, 2026', amount: '$15.49' },
  { date: '2026-11-04', label: 'November 4, 2026', amount: '$15.49' },
];

export default function DemoPage() {
  return (
    <main>
      <p>Last Charge by Sovereign Silence</p>
      <h1>See what keeps charging you</h1>
      <p>This sample uses made-up transactions. It does not upload a file, connect to a bank, or cancel anything.</p>
      <article className="card" aria-labelledby="sample-apple">
        <h2 id="sample-apple">APPLE.COM/BILL · Likely recurring charge</h2>
        <p>Why it was flagged: the same descriptor and amount appeared three times, 30 and 31 days apart.</p>
        <ul>
          {observations.map(({ date, label, amount }) => (
            <li key={date}><time dateTime={date}>{label}</time> · {amount}</li>
          ))}
        </ul>
        <p>Possible biller: Apple. The statement alone does not identify the exact purchase or prove it was a subscription.</p>
        <Link href="/guides/apple-com-bill">See how to verify an Apple charge</Link>
      </article>
      <article className="card">
        <h2>EXAMPLE GROCERY · Review</h2>
        <p>One $54.12 charge on the sample statement. There is not enough history to tell whether it repeats.</p>
      </article>
    </main>
  );
}
