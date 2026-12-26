import React from 'react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

interface ClientReplyPageProps {
  params: Promise<{ token: string }>;
}

export default async function ClientReplyPage({ params }: ClientReplyPageProps) {
  const { token } = await params;
  return (
    <div className="min-h-screen w-full bg-surface-alt flex flex-col">
      <header className="w-full px-6 md:px-12 h-16 flex items-center justify-between border-b border-line-soft bg-white">
        <BrandLogo href="/" />
        <span className="text-[12px] font-medium text-muted">Client Response Portal</span>
      </header>
      <main className="flex-1 flex items-center justify-center p-4">
        <RoutePlaceholder
          eyebrow="Public Reply Link"
          title="Client Reply Page"
          description="Clients will open expiring reply links here to answer clarification questions directly without needing an account."
          routePath={`/reply/${token}`}
          backLabel="Back to Landing Page"
          backHref="/"
        />
      </main>
    </div>
  );
}
