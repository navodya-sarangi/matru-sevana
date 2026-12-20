import './globals.css';

export const metadata = {
  title: 'Matru Sevana – Maternal & Child Health Connect',
  description: 'Pregnancy and child health records, clinic reminders and midwife support for working mothers.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><div className="demo">Demo project – please do not enter real health information.</div>{children}</body>
    </html>
  );
}
