import './globals.css';

export const metadata = { title: 'Last Charge', description: 'Find the subscriptions you forgot.' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
