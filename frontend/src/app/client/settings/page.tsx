'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogOut,
  Monitor,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { signOutUser } from '@/lib/supabase/auth-service';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';
import { NotificationSoundToggle } from '@/components/notifications/NotificationSoundToggle';

interface NotificationPrefs {
  emailNotifications: boolean;
  projectUpdates: boolean;
  messages: boolean;
  aiClarifications: boolean;
  changeRequests: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  emailNotifications: true,
  projectUpdates: true,
  messages: true,
  aiClarifications: true,
  changeRequests: true,
};

function ClientSettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab');
  const live = isSupabaseConfigured();
  const { user, updateProfile } = useClientWorkspace();

  const accountRef = useRef<HTMLElement>(null);
  const notificationsRef = useRef<HTMLElement>(null);

  const [fullName, setFullName] = useState(user.fullName);
  const [bio, setBio] = useState(user.bio);
  const [saving, setSaving] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(live);
  const [loggingOut, setLoggingOut] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);

  // Sync form inputs once workspace finishes hydrating the authenticated user profile
  useEffect(() => {
    setFullName(user.fullName);
    setBio(user.bio);
  }, [user.fullName, user.bio]);

  // Load persisted profile & notification preferences from Supabase
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    setLoadingSettings(true);
    fetch('/api/profile/settings', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok || !payload.ok) {
          throw new Error(payload.error || 'Could not load saved settings.');
        }
        return payload as {
          profile?: { fullName?: string; bio?: string };
          notificationPreferences?: Partial<NotificationPrefs>;
        };
      })
      .then((payload) => {
        if (controller.signal.aborted) return;
        if (payload.profile) {
          const nextName = payload.profile.fullName ?? user.fullName;
          const nextBio = payload.profile.bio ?? '';
          setFullName(nextName);
          setBio(nextBio);
          updateProfile({ fullName: nextName, bio: nextBio });
        }
        if (payload.notificationPreferences) {
          setPrefs({ ...DEFAULT_PREFS, ...payload.notificationPreferences });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setFeedback({
            tone: 'err',
            text: err instanceof Error ? err.message : 'Could not load saved settings.',
          });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSettings(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  // Scroll to target section when navigating via ?tab=account or ?tab=notifications
  useEffect(() => {
    if (activeTab === 'account') {
      accountRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (activeTab === 'notifications') {
      notificationsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeTab]);

  function showFeedback(text: string, tone: 'ok' | 'err' = 'ok') {
    setFeedback({ tone, text });
    if (tone === 'ok') {
      window.setTimeout(() => setFeedback(null), 2600);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedBio = bio.trim();
    if (!trimmedName || saving) return;

    setSaving(true);
    setFeedback(null);

    if (!live) {
      try {
        updateProfile({ fullName: trimmedName, bio: trimmedBio });
        showFeedback('Profile settings saved.');
      } finally {
        setSaving(false);
      }
      return;
    }

    try {
      const response = await fetch('/api/profile/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: trimmedName, bio: trimmedBio }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not save profile settings.');
      }
      const nextName = payload.profile?.fullName ?? trimmedName;
      const nextBio = payload.profile?.bio ?? trimmedBio;
      setFullName(nextName);
      setBio(nextBio);
      updateProfile({ fullName: nextName, bio: nextBio });
      showFeedback('Profile settings saved.');
    } catch (err) {
      showFeedback(
        err instanceof Error ? err.message : 'Could not save profile settings.',
        'err'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePref(key: keyof NotificationPrefs, nextValue: boolean) {
    if (savingPrefs || loadingSettings) return;
    const previous = prefs;
    const updated = { ...prefs, [key]: nextValue };
    setPrefs(updated);
    setFeedback(null);

    if (!live) {
      showFeedback('Notification preferences updated.');
      return;
    }

    setSavingPrefs(true);
    try {
      const response = await fetch('/api/profile/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationPreferences: updated }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not save notification preferences.');
      }
      if (payload.notificationPreferences) {
        setPrefs({ ...DEFAULT_PREFS, ...payload.notificationPreferences });
      }
      showFeedback('Notification preferences saved.');
    } catch (err) {
      setPrefs(previous);
      showFeedback(
        err instanceof Error ? err.message : 'Could not save notification preferences.',
        'err'
      );
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await signOutUser();
      router.push('/');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const initials = (user.fullName || 'C')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="h-full min-h-0 min-w-0 w-full flex flex-col gap-3 xl:gap-4 overflow-hidden">
      {/* Compact Pinned Header */}
      <div className="shrink-0 w-full max-w-[1120px] mx-auto px-0.5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="min-w-0">
          <span className="block text-[11.5px] sm:text-[12px] text-[#667085] uppercase tracking-[0.04em]">
            Preferences
          </span>
          <h1 className="text-[22px] sm:text-[24px] xl:text-[28px] leading-tight font-bold text-[#101828] break-words">
            Profile &amp; Settings
          </h1>
          <p className="mt-0.5 text-[13px] sm:text-[14px] text-[#475467] break-words">
            Manage your profile, notifications, account security, and workspace preferences.
          </p>
        </div>

        {feedback && (
          <div
            role={feedback.tone === 'err' ? 'alert' : 'status'}
            className={`w-full sm:w-auto max-w-full rounded-[10px] border px-3.5 py-2 text-[12.5px] sm:text-[13px] flex items-center gap-2 shrink-0 ${
              feedback.tone === 'err'
                ? 'border-[#f5332f]/40 bg-[#fdf0f2] text-[#b91c1c]'
                : 'border-[#22C55E]/40 bg-[#e6f9ed] text-[#15803d]'
            }`}
          >
            {feedback.tone === 'err' ? (
              <AlertCircle className="w-4 h-4 text-[#d92d20] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
            )}
            <span className="break-words min-w-0">{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Internal Scroll Container (zero browser-level scrollbar on all viewports) */}
      <div className="flex-1 min-h-0 min-w-0 w-full overflow-y-auto overflow-x-hidden dev-scroll pr-0.5 sm:pr-1">
        <div className="w-full max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 xl:gap-5 pb-4 min-w-0">
          {/* LEFT COLUMN (Profile + Account & Security) */}
          <div className="lg:col-span-7 flex flex-col gap-3.5 sm:gap-4 min-w-0">
            {/* Profile Information & Edit Form */}
            <form
              onSubmit={handleSaveProfile}
              className="dev-box p-4 sm:p-5 xl:p-6 flex flex-col gap-4 min-w-0 w-full"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pb-3.5 border-b border-[#dbe8f6] min-w-0">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
                  />
                ) : (
                  <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#2f6bff] text-white text-[18px] sm:text-[20px] font-semibold grid place-items-center shrink-0">
                    {initials}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] sm:text-[17px] font-bold text-[#101828] break-words">
                      {user.fullName}
                    </h2>
                    <span className="inline-flex items-center rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                      Client
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-[#475467] break-all">{user.email}</p>
                  <p className="mt-1 text-[12px] text-[#667085] inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span>Profile details sync to your Client workspace</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 min-w-0">
                <div className="min-w-0">
                  <label
                    htmlFor="s-name"
                    className="block text-[13px] font-medium text-[#101828] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="s-name"
                    name="fullName"
                    type="text"
                    required
                    disabled={loadingSettings || saving}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-w-0 dev-input !h-[40px]"
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="s-email"
                    className="block text-[13px] font-medium text-[#101828] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="s-email"
                    name="email"
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full min-w-0 dev-input !h-[40px] opacity-70 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="s-bio"
                  className="block text-[13px] font-medium text-[#101828] mb-1.5"
                >
                  Bio
                </label>
                <textarea
                  id="s-bio"
                  name="bio"
                  rows={3}
                  disabled={loadingSettings || saving}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share a brief summary about yourself and your projects..."
                  className="w-full min-w-0 dev-input !h-auto py-2.5 px-3 text-[13.5px] leading-relaxed resize-y"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={saving || loadingSettings}
                  className="w-full sm:w-auto min-w-[132px] min-h-[40px] px-5 dev-btn dev-blue text-[13.5px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {saving && <ButtonSpinner className="w-4 h-4" />}
                  <span>{saving ? 'Saving...' : 'Save Profile'}</span>
                </button>
              </div>
            </form>

            {/* Account & Security */}
            <section
              ref={accountRef}
              id="account"
              className={`dev-box p-4 sm:p-5 xl:p-6 flex flex-col gap-3.5 min-w-0 w-full ${
                activeTab === 'account' ? 'ring-2 ring-[#2f6bff]/40' : ''
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 text-[#2f6bff] shrink-0" />
                <h2 className="text-[16px] font-bold text-[#101828] break-words">
                  Account &amp; Security
                </h2>
              </div>

              <p className="text-[13px] sm:text-[13.5px] leading-relaxed text-[#475467] break-words">
                Account Role: <strong className="text-[#101828]">Client</strong> (authenticated
                via Supabase Auth and enforced server-side with role verification and Row Level
                Security).
              </p>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 pt-1">
                <Link
                  href="/reset-password?mode=change"
                  className="w-full sm:w-auto min-h-[40px] px-4 dev-btn dev-soft text-[13px] font-medium inline-flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>Reset password</span>
                </Link>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogout}
                  className="w-full sm:w-auto min-h-[40px] px-4 dev-btn text-[13px] font-medium inline-flex items-center justify-center gap-2 disabled:opacity-70"
                  style={{
                    color: '#d92d20',
                    background: '#fdf0f2',
                    borderColor: '#f7caca',
                  }}
                >
                  {loggingOut ? (
                    <ButtonSpinner className="w-4 h-4 shrink-0" />
                  ) : (
                    <LogOut className="w-4 h-4 shrink-0" />
                  )}
                  <span>{loggingOut ? 'Signing out...' : 'Logout of Session'}</span>
                </button>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (Notifications + Connected Accounts + Appearance) */}
          <div className="lg:col-span-5 flex flex-col gap-3.5 sm:gap-4 min-w-0">
            {/* Notification Settings with Responsive Accessible Toggle Switches */}
            <section
              ref={notificationsRef}
              id="notifications"
              className={`dev-box p-4 sm:p-5 xl:p-6 flex flex-col gap-2 min-w-0 w-full ${
                activeTab === 'notifications' ? 'ring-2 ring-[#2f6bff]/40' : ''
              }`}
            >
              <h2 className="text-[16px] font-bold text-[#101828] mb-1 break-words">
                Notification Settings
              </h2>
              <div className="divide-y divide-[#dbe8f6]">
                <NotificationSoundToggle
                  onChange={() => showFeedback('Notification sound preference updated.')}
                />
                {(
                  [
                    [
                      'emailNotifications',
                      'Email Notifications',
                      'Important account and brief emails',
                    ],
                    ['projectUpdates', 'Project Updates', 'Status and milestone alerts'],
                    ['messages', 'Chat Messages', 'Direct developer replies'],
                    [
                      'aiClarifications',
                      'AI Clarifications',
                      'When new questions need review',
                    ],
                    [
                      'changeRequests',
                      'Change Requests',
                      'Scope updates and new packet versions',
                    ],
                  ] as const
                ).map(([key, label, desc]) => {
                  const checked = prefs[key];
                  return (
                    <label
                      key={key}
                      htmlFor={`pref-${key}`}
                      className="flex items-center justify-between gap-3 py-3 cursor-pointer min-w-0"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-medium text-[#101828] break-words">
                          {label}
                        </span>
                        <span className="block text-[12px] text-[#667085] break-words">
                          {desc}
                        </span>
                      </span>

                      <span className="relative inline-flex items-center shrink-0">
                        <input
                          id={`pref-${key}`}
                          name={key}
                          type="checkbox"
                          disabled={loadingSettings || savingPrefs}
                          checked={checked}
                          onChange={(e) => void handleTogglePref(key, e.target.checked)}
                          className="sr-only peer"
                        />
                        <span
                          className={`w-10 h-6 rounded-full transition-colors duration-200 ${
                            checked ? 'bg-[#2f6bff]' : 'bg-[#cbd5e1]'
                          }`}
                        />
                        <span
                          className={`absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                            checked ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Connected Accounts & Appearance */}
            <section className="dev-box p-4 sm:p-5 xl:p-6 flex flex-col gap-3 min-w-0 w-full">
              <div className="flex items-center gap-2 min-w-0">
                <Monitor className="w-4 h-4 text-[#2f6bff] shrink-0" />
                <h2 className="text-[16px] font-bold text-[#101828] break-words">
                  Connected Accounts &amp; Appearance
                </h2>
              </div>

              <div className="flex flex-col gap-2 text-[13px] min-w-0">
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <span className="font-medium text-[#101828]">Google OAuth</span>
                  <span className="text-[12px] text-[#15803d] bg-[#e6f9ed] px-2.5 py-0.5 rounded-full shrink-0">
                    Supabase Auth
                  </span>
                </div>
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <span className="font-medium text-[#101828]">GitHub OAuth</span>
                  <span className="text-[12px] text-[#15803d] bg-[#e6f9ed] px-2.5 py-0.5 rounded-full shrink-0">
                    Supabase Auth
                  </span>
                </div>
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <span className="font-medium text-[#101828]">Workspace Theme</span>
                  <span className="text-[12px] text-[#1457e6] bg-[#e1eefe] px-2.5 py-0.5 rounded-full shrink-0">
                    BriefResolve Light
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ClientSettingsPage() {
  return (
    <Suspense fallback={null}>
      <ClientSettingsContent />
    </Suspense>
  );
}
