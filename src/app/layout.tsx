import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { EventContextProvider } from '@/context/EventContext';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Texas-Florida Golf Majors Showdown',
  description: 'Track live PGA Tour events, leaderboards, player headshots, and 18-hole scorecards in real-time.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-surface text-on-surface min-h-screen antialiased selection:bg-tertiary selection:text-on-tertiary`}>
        <AuthProvider>
          <EventContextProvider>
            {children}
          </EventContextProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

