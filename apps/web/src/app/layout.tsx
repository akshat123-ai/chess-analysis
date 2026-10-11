import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Chess Analysis Engine',
  description: 'Fast, secure chess analysis powered by Stockfish',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <title>Chess Analysis Engine</title>
      </head>
      <body>{children}</body>
    </html>
  );
}
