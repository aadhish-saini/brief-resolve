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
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { signOutUser } from '@/lib/supabase/auth-service';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';
import { NotificationSoundToggle } from '@/components/notifications/NotificationSoundToggle';

interface DevNotificationPrefs {
  emailNotifications: boolean;
  projectRequests: boolean;
  messages: boolean;
  deliverableFeedback: boolean;
  changeRequests: boolean;
}

const DEFAULT_PREFS: DevNotificationPrefs = {
  emailNotifications: true,
  projectRequests: true,
  messages: true,
  deliverableFeedback: true,
  changeRequests: true,
};

function DeveloperSettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab');
  const live = isSupabaseConfigured();
  const { profile, updateProfile } = useDeveloperWorkspace();

  const accountRef = useRef<HTMLElement>(null);
  const notificationsRef = useRef<HTMLElement>(null);

  const [fullName, setFullName] = useState(profile.fullName);
  const [title, setTitle] = useState(profile.title);
  const [bio, setBio] = useState(profile.bio);
  const [saving, setSaving] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [loadingPrefs, setLoadingPrefs] = useState(live);
  const [loggingOut, setLoggingOut] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [prefs, setPrefs] = useState<DevNotificationPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    setFullName(profile.fullName);
    setTitle(profile.title);
    setBio(profile.bio);
  }, [profile.fullName, profile.title, profile.bio]);

  // Load persisted notification preferences from Supabase
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    setLoadingPrefs(true);
    fetch('/api/profile/settings', { cache: 'no-store', signal: controller.signal })
      .then(async (res) => {
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          notificationPreferences?: Partial<DevNotificationPrefs>;
        };
        if (!res.ok || !payload.ok) {
          throw new Error(payload.error || 'Could not load notification preferences.');
        }
        if (!controller.signal.aborted && payload.notificationPreferences) {
          setPrefs({
            emailNotifications:
              payload.notificationPreferences.emailNotifications ?? DEFAULT_PREFS.emailNotifications,
            projectRequests:
              payload.notificationPreferences.projectRequests ?? DEFAULT_PREFS.projectRequests,
            messages: payload.notificationPreferences.messages ?? DEFAULT_PREFS.messages,
            deliverableFeedback:
              payload.notificationPreferences.deliverableFeedback ??
              DEFAULT_PREFS.deliverableFeedback,
            changeRequests:
              payload.notificationPreferences.changeRequests ?? DEFAULT_PREFS.changeRequests,
          });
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
        if (!controller.signal.aborted) setLoadingPrefs(false);
      });
    return () => controller.abort();
  }, [live]);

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

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await updateProfile({
        fullName: fullName.trim(),
        title: title.trim(),
        bio: bio.trim(),
      });
      showFeedback(res.note, res.ok ? 'ok' : 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePref(key: keyof DevNotificationPrefs, nextValue: boolean) {
    if (savingPrefs || loadingPrefs) return;
    const previous = prefs;
    const nextPrefs = { ...prefs, [key]: nextValue };
    setPrefs(nextPrefs);
    setFeedback(null);

    if (!live) {
      showFeedback('Notification preferences updated.');
      return;
    }

    setSavingPrefs(true);
    try {
      const res = await fetch('/api/profile/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationPreferences: nextPrefs }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        notificationPreferences?: Partial<DevNotificationPrefs>;
      };
      if (!res.ok || !payload.ok) {
        throw new Error(payload.error || 'Could not save notification preferences.');
      }
      if (payload.notificationPreferences) {
        setPrefs({
          emailNotifications:
            payload.notificationPreferences.emailNotifications ?? nextPrefs.emailNotifications,
          projectRequests:
            payload.notificationPreferences.projectRequests ?? nextPrefs.projectRequests,
          messages: payload.notificationPreferences.messages ?? nextPrefs.messages,
          deliverableFeedback:
            payload.notificationPreferences.deliverableFeedback ?? nextPrefs.deliverableFeedback,
          changeRequests:
            payload.notificationPreferences.changeRequests ?? nextPrefs.changeRequests,
        });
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

  const initials = (profile.fullName || 'D')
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
            Manage your account, notifications, security, and workspace preferences.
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

      {/* Internal Scroll Area */}
      <div className="flex-1 min-h-0 min-w-0 w-full overflow-y-auto overflow-x-hidden dev-scroll pr-0.5 sm:pr-1">
        <div className="w-full max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 xl:gap-5 pb-4 min-w-0">
          {/* LEFT COLUMN */}
          <div className="lg:col-span-7 flex flex-col gap-3.5 sm:gap-4 min-w-0">
            <form
              onSubmit={handleSaveAccount}
              className="dev-box p-4 sm:p-5 xl:p-6 flex flex-col gap-4 min-w-0 w-full"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pb-3.5 border-b border-[#dbe8f6] min-w-0">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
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
                      {profile.fullName}
                    </h2>
                    <span className="inline-flex items-center rounded-full bg-[#e6f9ed] text-[#15803d] px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                      Developer
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-[#475467] break-all">{profile.email}</p>
                  <p className="mt-1 text-[12px] text-[#667085] inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Manage full portfolio &amp; skills in{' '}
                      <Link href="/developer/profile" className="text-[#1457e6] hover:underline">
                        My Profile
                      </Link>
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 min-w-0">
                <div className="min-w-0">
                  <label
                    htmlFor="ds-name"
                    className="block text-[13px] font-medium text-[#101828] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="ds-name"
                    name="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-w-0 dev-input !h-[40px]"
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="ds-email"
                    className="block text-[13px] font-medium text-[#101828] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="ds-email"
                    name="email"
                    type="email"
                    value={profile.email}
                    disabled
                    className="w-full min-w-0 dev-input !h-[40px] opacity-70 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="ds-title"
                  className="block text-[13px] font-medium text-[#101828] mb-1.5"
                >
                  Headline
                </label>
                <input
                  id="ds-title"
                  name="headline"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-w-0 dev-input !h-[40px]"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="ds-bio"
                  className="block text-[13px] font-medium text-[#101828] mb-1.5"
                >
                  Short Bio
                </label>
                <textarea
                  id="ds-bio"
                  name="bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full min-w-0 dev-input !h-auto py-2.5 px-3 text-[13.5px] leading-relaxed resize-y"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={saving}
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
                Account Role: <strong className="text-[#101828]">Developer</strong> (authenticated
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

          {/* RIGHT COLUMN */}
          <div className="lg:col-span-5 flex flex-col gap-3.5 sm:gap-4 min-w-0">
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
                    [
                      'projectRequests',
                      'Project Requests',
                      'Alerts when clients invite you',
                    ],
                    ['messages', 'Chat Messages', 'Direct client replies'],
                    [
                      'deliverableFeedback',
                      'Deliverable Feedback',
                      'Approvals or requested revisions',
                    ],
                    [
                      'changeRequests',
                      'Change Requests',
                      'New scope change submissions',
                    ],
                  ] as const
                ).map(([key, label, desc]) => {
                  const checked = prefs[key];
                  return (
                    <label
                      key={key}
                      htmlFor={`dev-pref-${key}`}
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
                          id={`dev-pref-${key}`}
                          name={key}
                          type="checkbox"
                          disabled={loadingPrefs || savingPrefs}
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

export default function DeveloperSettingsPage() {
  return (
    <Suspense fallback={null}>
      <DeveloperSettingsContent />
    </Suspense>
  );
}
