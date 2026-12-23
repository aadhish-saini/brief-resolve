import React from 'react';
import { DeveloperDashboardShell } from '@/components/developer/DeveloperDashboardShell';
import { requireRole } from '@/lib/supabase/server-auth';

export default async function DeveloperLayout({ children }: { children: React.ReactNode }) {
  // Server-side role verification prevents unauthorized access or wrong-role flash
  await requireRole('developer');
  return <DeveloperDashboardShell>{children}</DeveloperDashboardShell>;
}
