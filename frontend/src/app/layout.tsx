import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import localFont from 'next/font/local';
import './globals.css';
import { ConnectionStatusBanner } from '@/components/ui/ConnectionStatusBanner';
import { isClerkConfigured } from '@/lib/auth/provider';
import { TopProgressBar } from '@/components/ui/TopProgressBar';

const instrumentSans = localFont({
  src: '../../public/fonts/instrument-sans.woff2',
  weight: '400 700',
  variable: '--font-display',
  display: 'swap',
});

const urbanist = localFont({
  src: '../../public/fonts/urbanist.woff2',
  weight: '400 700',
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BriefResolve — Turn Messy Messages Into Clear Project Briefs',
  description:
    'Transform vague client requests into structured, verified project requirements. Identify missing details, ask the right questions, and create briefs your team can confidently execute.',
  icons: {
    icon: [{ url: '/icons/briefresolve_favicon.svg', type: 'image/svg+xml' }],
    shortcut: '/icons/briefresolve_favicon.svg',
    apple: '/icons/briefresolve_favicon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const content = <><TopProgressBar />{children}<ConnectionStatusBanner /></>;
  return (
    <html lang="en" className={`${instrumentSans.variable} ${urbanist.variable}`}>
      <body className="font-sans antialiased bg-[#f3f5f8] text-[#172b4d] selection:bg-[#dbeafe] selection:text-[#1d4ed8]">
        {isClerkConfigured() ? <ClerkProvider signInUrl="/login" signUpUrl="/register" afterSignOutUrl="/">{content}</ClerkProvider> : content}
      </body>
    </html>
  );
}
