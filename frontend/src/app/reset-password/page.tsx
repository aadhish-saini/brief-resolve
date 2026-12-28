'use client';

import { AuthenticationForm } from '@/components/auth/AuthenticationModal';

export default function ResetPasswordPage() {
  return <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
    <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <AuthenticationForm mode="forgot" onModeChange={() => window.location.assign('/login')} />
    </div>
  </main>;
}
