import '@fontsource-variable/inter';
import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Chess Analysis Engine',
  description: 'Fast, secure chess analysis powered by Stockfish',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" data-board-theme="green" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
