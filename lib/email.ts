import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const from = process.env.EMAIL_FROM || 'Last Charge <hello@example.com>';

async function send(to: string, subject: string, html: string) {
  if (!resend) {
    console.log('[email skipped]', to, subject);
    return;
  }
  await resend.emails.send({ from, to, subject, html });
}

export async function sendReportReady(email: string, reportUrl: string) {
  await send(email, 'Your Last Charge report is ready', `<p>Your statement check is finished.</p><p><a href="${reportUrl}">Open your report</a></p>`);
}

export async function sendRenewalAlert(email: string, merchant: string, amount: number, date: string) {
  await send(email, `Renewal in 7 days: ${merchant}`, `<p><strong>${merchant}</strong> renews for $${amount.toFixed(2)} on ${date}.</p>`);
}

export async function sendPaymentFailed(email: string) {
  await send(email, 'Your Last Charge payment failed', `<p>We could not process your payment. Update your card to keep alerts active.</p>`);
}
