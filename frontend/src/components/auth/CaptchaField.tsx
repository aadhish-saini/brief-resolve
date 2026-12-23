'use client';

import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import HCaptcha from '@hcaptcha/react-hcaptcha';
import { ShieldAlert } from 'lucide-react';

export interface CaptchaFieldHandle {
  reset: () => void;
}

interface CaptchaFieldProps {
  onVerify: (token: string) => void;
  onExpire: () => void;
  onError: (message: string) => void;
  error?: string | null;
}

export function getHCaptchaSiteKey(): string | null {
  const key = process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY?.trim();
  if (!key || key.toUpperCase().startsWith('YOUR_')) return null;
  return key;
}

export function isHCaptchaConfigured(): boolean {
  return getHCaptchaSiteKey() !== null;
}

/**
 * Reusable hCaptcha challenge component for Supabase Auth forms.
 * Uses ONLY the public `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` (never the secret key).
 */
export const CaptchaField = forwardRef<CaptchaFieldHandle, CaptchaFieldProps>(
  function CaptchaField({ onVerify, onExpire, onError, error }, ref) {
    const widgetRef = useRef<HCaptcha>(null);
    const siteKey = getHCaptchaSiteKey();

    useImperativeHandle(ref, () => ({
      reset() {
        widgetRef.current?.resetCaptcha();
      },
    }));

    if (!siteKey) {
      return (
        <div
          role="note"
          className="rounded-[10px] border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-[12px] text-[#1E3A8A] flex items-center gap-2"
        >
          <ShieldAlert className="w-4 h-4 shrink-0 text-[#2563EB]" />
          <span>
            hCaptcha is not configured yet (set{' '}
            <code className="font-mono text-[11.5px]">NEXT_PUBLIC_HCAPTCHA_SITE_KEY</code> in{' '}
            <code className="font-mono text-[11.5px]">frontend/.env.local</code>).
          </span>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center gap-1.5">
        <div className="max-w-full overflow-x-auto flex justify-center">
          <HCaptcha
            ref={widgetRef}
            sitekey={siteKey}
            theme="light"
            onVerify={(token) => onVerify(token)}
            onExpire={() => {
              widgetRef.current?.resetCaptcha();
              onExpire();
            }}
            onChalExpired={() => {
              widgetRef.current?.resetCaptcha();
              onExpire();
            }}
            onError={() => {
              widgetRef.current?.resetCaptcha();
              onError('CAPTCHA verification failed to load or expired. Please try again.');
            }}
          />
        </div>
        {error && (
          <p role="alert" className="text-[12px] text-[#DC2626] text-center">
            {error}
          </p>
        )}
      </div>
    );
  }
);
