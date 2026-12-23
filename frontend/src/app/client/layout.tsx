import React from 'react';
import { ClientDashboardShell } from '@/components/client/ClientDashboardShell';
import { requireRole } from '@/lib/supabase/server-auth';

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  // Server-side role verification prevents unauthorized access or wrong-role flash
  await requireRole('client');
  return <ClientDashboardShell>{children}</ClientDashboardShell>;
}
