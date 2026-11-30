import Link from 'next/link';

export const metadata = {
  title: 'What Is APPLE.COM/BILL on My Statement? | Last Charge',
  description: 'Learn what APPLE.COM/BILL can mean, how to verify the purchase with Apple, and when to check your subscriptions.',
};

export default function AppleBillGuide() {
  return (
    <main>
      <p>Last Charge by Sovereign Silence</p>
      <h1>What is APPLE.COM/BILL on my statement?</h1>
      <p>APPLE.COM/BILL can appear for apps, subscriptions, media, or other Apple purchases. The label by itself does not tell you what you bought or whether it will renew.</p>
      <ol>
        <li>Open <a href="https://reportaproblem.apple.com/">Apple’s purchase history</a> and look for the charge. Use the amount and date as clues.</li>
        <li>If you organize a Family Sharing group with Purchase Sharing enabled, check purchases by family members as well.</li>
        <li>If you confirm it is a subscription you no longer want, follow <a href="https://support.apple.com/billing">Apple’s subscription and billing instructions</a>. Canceling a subscription and requesting a refund are separate actions.</li>
      </ol>
      <p><a href="https://support.apple.com/en-us/120164">Read Apple’s guidance on APPLE.COM/BILL charges</a>.</p>
      <p><Link href="/demo">See this charge in a sample Last Charge report</Link></p>
    </main>
  );
}
