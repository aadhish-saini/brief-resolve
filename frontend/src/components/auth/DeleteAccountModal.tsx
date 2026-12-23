'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2, Trash2, X } from 'lucide-react';
import { signOutUser } from '@/lib/supabase/auth-service';

interface DeleteAccountModalProps {
  isOpen: boolean;
  email: string;
  role: 'client' | 'developer';
  onClose: () => void;
}

export function DeleteAccountModal({
  isOpen,
  email,
  role,
  onClose,
}: DeleteAccountModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmText('');
    setError(null);
    setSubmitting(false);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, submitting]);

  if (!mounted || !isOpen) return null;

  const isConfirmed = confirmText === 'DELETE';

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!isConfirmed || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/account/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: confirmText }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        setError(payload.error || 'Unable to permanently delete your account right now.');
        setSubmitting(false);
        return;
      }

      // Clear local preview storage & sign out browser session cleanly
      try {
        window.localStorage.removeItem(
          role === 'developer'
            ? 'briefresolve_developer_workspace_v1'
            : 'briefresolve_client_workspace_v1'
        );
      } catch {
        // Ignore storage errors
      }

      await signOutUser();
      onClose();
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Network error while attempting account deletion.'
      );
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] bg-[#0b2545]/50 backdrop-blur-[3px] grid place-items-center p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-account-title"
        onSubmit={handleDelete}
        onClick={(e) => e.stopPropagation()}
        className="dev-modal w-full max-w-[460px] overflow-hidden bg-white"
      >
        <div className="px-5 py-4 border-b border-[#dbe8f6] flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-[10px] bg-[#fdf0f2] border border-[#f5c2c7] text-[#d92d20] grid place-items-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="delete-account-title"
                className="text-[16.5px] font-bold text-[#101828] leading-tight"
              >
                Delete Account
              </h2>
              <p className="text-[12px] text-[#667085] truncate">{email}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="dev-btn w-8 h-8 grid place-items-center shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4 text-[#344054]" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-[13.5px]">
          <p className="text-[#344054] leading-relaxed">
            This will permanently delete your BriefResolve{' '}
            <strong className="text-[#101828]">
              {role === 'developer' ? 'Developer' : 'Client'}
            </strong>{' '}
            account and remove associated profile and workspace data. This action{' '}
            <strong className="text-[#b42318]">cannot be undone</strong>.
          </p>

          <div>
            <label
              htmlFor="delete-confirm-input"
              className="block text-[13px] font-medium text-[#101828] mb-1.5"
            >
              Type <span className="font-mono font-bold text-[#b42318]">DELETE</span> to confirm
            </label>
            <input
              id="delete-confirm-input"
              type="text"
              autoComplete="off"
              autoFocus
              disabled={submitting}
              value={confirmText}
              onChange={(e) => {
                setConfirmText(e.target.value);
                setError(null);
              }}
              placeholder="DELETE"
              className="w-full dev-input !h-[40px] font-mono tracking-wide"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[10px] border border-[#f5c2c7] bg-[#fdf0f2] px-3.5 py-2.5 text-[12.5px] text-[#b42318] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#dbe8f6] bg-[#f8fbff] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="dev-btn dev-soft h-[38px] px-4 text-[13px] font-medium disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!isConfirmed || submitting}
            className="h-[38px] px-4 rounded-[10px] bg-[#d92d20] hover:bg-[#b42318] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>Permanently Delete Account</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
