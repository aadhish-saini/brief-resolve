'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Briefcase,
  CheckCircle2,
  Code2,
  Edit3,
  ExternalLink,
  Github,
  Globe,
  GraduationCap,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useDeveloperWorkspace } from '@/hooks/useDeveloperWorkspace';
import { getSafeRenderHref } from '@/lib/validation/profile-validation';
import { ButtonSpinner } from '@/components/ui/LoadingPrimitives';
import type {
  DevEditableProfile,
  DevPortfolioEntry,
  DevWorkExperience,
} from '@/types/developer-workspace';

const csvToArr = (val: string) =>
  val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export default function DeveloperProfilePage() {
  const router = useRouter();
  const { profile, updateProfile } = useDeveloperWorkspace();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [draft, setDraft] = useState<DevEditableProfile>(profile);
  const [langText, setLangText] = useState(profile.technicalSkills.languages.join(', '));
  const [fwText, setFwText] = useState(profile.technicalSkills.frameworks.join(', '));
  const [dbText, setDbText] = useState(profile.technicalSkills.databases.join(', '));
  const [toolText, setToolText] = useState(profile.technicalSkills.tools.join(', '));
  const [proSkillsText, setProSkillsText] = useState(profile.professionalSkills.join(', '));
  const [certText, setCertText] = useState(profile.certifications.join(', '));
  const [workTypesText, setWorkTypesText] = useState(profile.workTypes.join(', '));

  useEffect(() => {
    setDraft(profile);
    setLangText(profile.technicalSkills.languages.join(', '));
    setFwText(profile.technicalSkills.frameworks.join(', '));
    setDbText(profile.technicalSkills.databases.join(', '));
    setToolText(profile.technicalSkills.tools.join(', '));
    setProSkillsText(profile.professionalSkills.join(', '));
    setCertText(profile.certifications.join(', '));
    setWorkTypesText(profile.workTypes.join(', '));
  }, [profile]);

  function startEdit() {
    setDraft(profile);
    setEditing(true);
  }

  function cancelEdit() {
    setDraft(profile);
    setEditing(false);
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      const updated: DevEditableProfile = {
        ...draft,
        technicalSkills: {
          languages: csvToArr(langText),
          frameworks: csvToArr(fwText),
          databases: csvToArr(dbText),
          tools: csvToArr(toolText),
        },
        professionalSkills: csvToArr(proSkillsText),
        certifications: csvToArr(certText),
        workTypes: csvToArr(workTypesText),
      };
      const res = await updateProfile(updated);
      setEditing(false);
      setToast(res.note);
      router.refresh();
      window.setTimeout(() => setToast(null), 3200);
    } finally {
      setSaving(false);
    }
  }

  function addExperience() {
    const entry: DevWorkExperience = {
      id: `exp-${Date.now()}`,
      company: '',
      role: '',
      duration: '',
      responsibilities: '',
    };
    setDraft((prev) => ({ ...prev, experience: [...prev.experience, entry] }));
  }

  function addPortfolio() {
    const entry: DevPortfolioEntry = {
      id: `pf-${Date.now()}`,
      title: '',
      description: '',
      technologies: [],
      contribution: '',
    };
    setDraft((prev) => ({ ...prev, portfolio: [...prev.portfolio, entry] }));
  }

  const initials = (profile.fullName || 'D')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const availabilityBadge =
    profile.availability === 'Available'
      ? 'bg-[#e6f9ed] text-[#15803d]'
      : profile.availability === 'Busy'
      ? 'bg-[#fef3c7] text-[#b54708]'
      : 'bg-[#fdf0f2] text-[#b42318]';

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 xl:gap-4 overflow-hidden">
      {/* Pinned Header */}
      <div className="shrink-0 w-full max-w-[1160px] mx-auto px-0.5 flex flex-wrap items-end justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-[24px] xl:text-[31px] leading-[1.15] font-bold text-[#101828]">
            My Profile
          </h1>
          <p className="text-[13.5px] xl:text-[15px] text-[#344054] mt-0.5">
            Showcase your skills, portfolio, experience, and work preferences to clients.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast && (
            <span
              role="status"
              className="rounded-[10px] border border-[#22C55E]/40 bg-[#e6f9ed] px-3 py-1.5 text-[12.5px] text-[#15803d] inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
              {toast}
            </span>
          )}
          {editing ? (
            <>
              <button
                type="button"
                onClick={cancelEdit}
                className="dev-btn dev-soft h-[38px] px-4 text-[13px] font-medium inline-flex items-center gap-1.5"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="dev-btn dev-blue h-[38px] px-4 text-[13px] font-medium inline-flex items-center justify-center gap-1.5 min-w-[136px] disabled:opacity-65"
              >
                {saving ? <ButtonSpinner className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={startEdit}
              className="dev-btn dev-blue h-[38px] px-4 text-[13px] font-medium inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-4 h-4" />
              Edit Profile
            </button>
          )}
        </div>
      </div>

      {/* Scrollable 8-Section Content */}
      <div className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden dev-scroll pr-0.5 sm:pr-1">
        <div className="w-full max-w-[1160px] mx-auto space-y-4 pb-5">
          {/* 01. Personal Information */}
          <section className="dev-box p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[#dbe8f6]">
              <h2 className="text-[16px] font-bold text-[#101828]">
                <span className="text-[#2f6bff] mr-2">01.</span>{' '}
                Personal Information
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${availabilityBadge}`}
              >
                {profile.availability}
              </span>
            </div>

            {editing ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[13px]">
                <div>
                  <label className="block font-medium text-[#101828] mb-1">Full Name</label>
                  <input
                    type="text"
                    value={draft.fullName}
                    onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">
                    Professional Title
                  </label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">Location</label>
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">Phone</label>
                  <input
                    type="text"
                    value={draft.phone}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-[#101828] mb-1">Bio</label>
                  <textarea
                    rows={3}
                    value={draft.bio}
                    onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                    className="w-full dev-input !h-auto py-2 px-3 resize-y"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-4 sm:items-start">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
                  />
                ) : (
                  <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#2f6bff] text-white text-[22px] font-bold grid place-items-center shrink-0">
                    {initials}
                  </span>
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <h3 className="text-[20px] font-bold text-[#101828]">{profile.fullName}</h3>
                    <p className="text-[14px] font-medium text-[#1457e6]">{profile.title}</p>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[#344054]">{profile.bio}</p>
                  <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-[#475467] pt-1">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#2f6bff]" />
                      {profile.location || 'Location not set'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#2f6bff]" />
                      {profile.email}
                    </span>
                    {profile.phone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#2f6bff]" />
                        {profile.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 02. Technical Expertise */}
          <section className="dev-box p-4 sm:p-6">
            <h2 className="text-[16px] font-bold text-[#101828] pb-3 mb-4 border-b border-[#dbe8f6] flex items-center gap-2">
              <span className="text-[#2f6bff]">02.</span>
              <Code2 className="w-4 h-4 text-[#2f6bff]" />
              Technical Expertise
            </h2>

            {editing ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[13px]">
                <div>
                  <label className="block font-medium text-[#101828] mb-1">
                    Languages (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={langText}
                    onChange={(e) => setLangText(e.target.value)}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">
                    Frameworks &amp; Libraries
                  </label>
                  <input
                    type="text"
                    value={fwText}
                    onChange={(e) => setFwText(e.target.value)}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">Databases</label>
                  <input
                    type="text"
                    value={dbText}
                    onChange={(e) => setDbText(e.target.value)}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">Cloud &amp; Tools</label>
                  <input
                    type="text"
                    value={toolText}
                    onChange={(e) => setToolText(e.target.value)}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(
                  [
                    ['Languages', profile.technicalSkills.languages],
                    ['Frameworks & Libraries', profile.technicalSkills.frameworks],
                    ['Databases', profile.technicalSkills.databases],
                    ['Cloud & Tools', profile.technicalSkills.tools],
                  ] as const
                ).map(([label, items]) => (
                  <div key={label}>
                    <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#667085] mb-2">
                      {label}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {items.length > 0 ? (
                        items.map((item) => (
                          <span
                            key={item}
                            className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-1 text-[12px] font-medium"
                          >
                            {item}
                          </span>
                        ))
                      ) : (
                        <span className="text-[12.5px] text-[#667085]">None added</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 03. Professional Skills */}
          <section className="dev-box p-4 sm:p-6">
            <h2 className="text-[16px] font-bold text-[#101828] pb-3 mb-4 border-b border-[#dbe8f6]">
              <span className="text-[#2f6bff] mr-2">03.</span>{' '}
              Professional Skills
            </h2>

            {editing ? (
              <div className="text-[13px]">
                <label className="block font-medium text-[#101828] mb-1">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={proSkillsText}
                  onChange={(e) => setProSkillsText(e.target.value)}
                  className="w-full dev-input !h-[38px]"
                />
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {profile.professionalSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-[#e6f9ed] text-[#15803d] px-3 py-1 text-[12.5px] font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 04. Experience */}
          <section className="dev-box p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#dbe8f6]">
              <h2 className="text-[16px] font-bold text-[#101828] flex items-center gap-2">
                <span className="text-[#2f6bff]">04.</span>
                <Briefcase className="w-4 h-4 text-[#2f6bff]" />
                {profile.totalExperience ? `Experience (${profile.totalExperience})` : 'Experience'}
              </h2>
              {editing && (
                <button
                  type="button"
                  onClick={addExperience}
                  className="dev-btn dev-soft h-[32px] px-3 text-[12px] font-medium inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Role
                </button>
              )}
            </div>

            {editing ? (
              <div className="space-y-3 text-[13px]">
                <div className="max-w-xs">
                  <label className="block font-medium text-[#101828] mb-1">Total Experience</label>
                  <input
                    type="text"
                    value={draft.totalExperience}
                    onChange={(e) => setDraft({ ...draft, totalExperience: e.target.value })}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                {draft.experience.map((exp, idx) => (
                  <div
                    key={exp.id}
                    className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-3.5 space-y-2.5"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-[12px] font-semibold text-[#667085]">
                        Role #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            experience: p.experience.filter((item) => item.id !== exp.id),
                          }))
                        }
                        className="text-[#d92d20] hover:underline inline-flex items-center gap-1 text-[12px] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        placeholder="Role title"
                        value={exp.role}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            experience: p.experience.map((item) =>
                              item.id === exp.id ? { ...item, role: e.target.value } : item
                            ),
                          }))
                        }
                        className="dev-input !h-[36px]"
                      />
                      <input
                        placeholder="Company"
                        value={exp.company}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            experience: p.experience.map((item) =>
                              item.id === exp.id ? { ...item, company: e.target.value } : item
                            ),
                          }))
                        }
                        className="dev-input !h-[36px]"
                      />
                      <input
                        placeholder="Duration (e.g. 2022–Present)"
                        value={exp.duration}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            experience: p.experience.map((item) =>
                              item.id === exp.id ? { ...item, duration: e.target.value } : item
                            ),
                          }))
                        }
                        className="dev-input !h-[36px]"
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Key responsibilities..."
                      value={exp.responsibilities}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          experience: p.experience.map((item) =>
                            item.id === exp.id
                              ? { ...item, responsibilities: e.target.value }
                              : item
                          ),
                        }))
                      }
                      className="w-full dev-input !h-auto py-2 px-3"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {profile.experience.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[14.5px] font-bold text-[#101828]">{exp.role}</h3>
                        <p className="text-[13px] font-medium text-[#1457e6]">{exp.company}</p>
                      </div>
                      <span className="rounded-full bg-[#e1eefe] text-[#344054] px-2.5 py-0.5 text-[11.5px] font-medium">
                        {exp.duration}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] text-[#344054] leading-relaxed">
                      {exp.responsibilities}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 05. Portfolio & Projects */}
          <section className="dev-box p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#dbe8f6]">
              <h2 className="text-[16px] font-bold text-[#101828]">
                <span className="text-[#2f6bff] mr-2">05.</span>{' '}
                Portfolio &amp; Projects
              </h2>
              {editing && (
                <button
                  type="button"
                  onClick={addPortfolio}
                  className="dev-btn dev-soft h-[32px] px-3 text-[12px] font-medium inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Project
                </button>
              )}
            </div>

            {editing ? (
              <div className="space-y-3 text-[13px]">
                {draft.portfolio.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-3.5 space-y-2.5"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-[12px] font-semibold text-[#667085]">
                        Project #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            portfolio: p.portfolio.filter((pf) => pf.id !== item.id),
                          }))
                        }
                        className="text-[#d92d20] hover:underline inline-flex items-center gap-1 text-[12px] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        placeholder="Project title"
                        value={item.title}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            portfolio: p.portfolio.map((pf) =>
                              pf.id === item.id ? { ...pf, title: e.target.value } : pf
                            ),
                          }))
                        }
                        className="dev-input !h-[36px]"
                      />
                      <input
                        placeholder="Your contribution"
                        value={item.contribution}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            portfolio: p.portfolio.map((pf) =>
                              pf.id === item.id ? { ...pf, contribution: e.target.value } : pf
                            ),
                          }))
                        }
                        className="dev-input !h-[36px]"
                      />
                      <input
                        placeholder="Technologies (comma-separated)"
                        value={item.technologies.join(', ')}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            portfolio: p.portfolio.map((pf) =>
                              pf.id === item.id
                                ? { ...pf, technologies: csvToArr(e.target.value) }
                                : pf
                            ),
                          }))
                        }
                        className="dev-input !h-[36px] sm:col-span-2"
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Short description..."
                      value={item.description}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          portfolio: p.portfolio.map((pf) =>
                            pf.id === item.id ? { ...pf, description: e.target.value } : pf
                          ),
                        }))
                      }
                      className="w-full dev-input !h-auto py-2 px-3"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        placeholder="Live URL (optional)"
                        value={item.liveUrl || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            portfolio: p.portfolio.map((pf) =>
                              pf.id === item.id ? { ...pf, liveUrl: e.target.value } : pf
                            ),
                          }))
                        }
                        className="dev-input !h-[36px]"
                      />
                      <input
                        placeholder="GitHub URL (optional)"
                        value={item.githubUrl || ''}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            portfolio: p.portfolio.map((pf) =>
                              pf.id === item.id ? { ...pf, githubUrl: e.target.value } : pf
                            ),
                          }))
                        }
                        className="dev-input !h-[36px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {profile.portfolio.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-[12px] border border-[#dbe8f6] bg-[#f8fbff] p-4 flex flex-col gap-2.5"
                  >
                    <h3 className="text-[15px] font-bold text-[#101828]">{item.title}</h3>
                    <p className="text-[13px] text-[#344054] leading-relaxed">{item.description}</p>
                    <p className="text-[12px] text-[#475467]">
                      <strong className="text-[#101828]">Contribution:</strong> {item.contribution}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.technologies.map((tech) => (
                        <span
                          key={tech}
                          className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-0.5 text-[11px] font-medium"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                    {(getSafeRenderHref(item.liveUrl) || getSafeRenderHref(item.githubUrl)) && (
                      <div className="flex flex-wrap gap-3 pt-1 text-[12px] font-medium">
                        {getSafeRenderHref(item.liveUrl) && (
                          <a
                            href={getSafeRenderHref(item.liveUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#1457e6] hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Live Demo
                          </a>
                        )}
                        {getSafeRenderHref(item.githubUrl) && (
                          <a
                            href={getSafeRenderHref(item.githubUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#344054] hover:underline"
                          >
                            <Github className="w-3.5 h-3.5" />
                            GitHub
                          </a>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* 06. Education & Certifications */}
          <section className="dev-box p-4 sm:p-6">
            <h2 className="text-[16px] font-bold text-[#101828] pb-3 mb-4 border-b border-[#dbe8f6] flex items-center gap-2">
              <span className="text-[#2f6bff]">06.</span>
              <GraduationCap className="w-4 h-4 text-[#2f6bff]" />
              Education &amp; Certifications
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px]">
              <div className="space-y-2.5">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#667085]">
                  Education
                </h3>
                {profile.education.map((edu) => (
                  <div
                    key={edu.id}
                    className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] p-3"
                  >
                    <p className="font-bold text-[#101828]">{edu.degree}</p>
                    <p className="text-[#475467]">
                      {edu.institution} · {edu.year}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#667085]">
                  Certifications
                </h3>
                {editing ? (
                  <input
                    type="text"
                    value={certText}
                    onChange={(e) => setCertText(e.target.value)}
                    placeholder="Comma-separated certifications"
                    className="w-full dev-input !h-[38px]"
                  />
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.certifications.map((cert) => (
                      <span
                        key={cert}
                        className="rounded-full bg-[#e1eefe] text-[#1457e6] px-2.5 py-1 text-[12px] font-medium"
                      >
                        {cert}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 07. Work Preferences */}
          <section className="dev-box p-4 sm:p-6">
            <h2 className="text-[16px] font-bold text-[#101828] pb-3 mb-4 border-b border-[#dbe8f6]">
              <span className="text-[#2f6bff] mr-2">07.</span>{' '}
              Work Preferences
            </h2>

            {editing ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[13px]">
                <div>
                  <label className="block font-medium text-[#101828] mb-1">Availability</label>
                  <select
                    value={draft.availability}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        availability: e.target.value as DevEditableProfile['availability'],
                      })
                    }
                    className="w-full dev-select !h-[38px]"
                  >
                    <option value="Available">Available</option>
                    <option value="Busy">Busy</option>
                    <option value="Not Available">Not Available</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">
                    Pricing Preference
                  </label>
                  <input
                    type="text"
                    value={draft.pricingPreference}
                    onChange={(e) => setDraft({ ...draft, pricingPreference: e.target.value })}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">
                    Preferred Duration
                  </label>
                  <input
                    type="text"
                    value={draft.preferredDuration}
                    onChange={(e) => setDraft({ ...draft, preferredDuration: e.target.value })}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">
                    Work Types (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={workTypesText}
                    onChange={(e) => setWorkTypesText(e.target.value)}
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[13px]">
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] p-3">
                  <span className="block text-[11px] uppercase text-[#667085]">Availability</span>
                  <span className="font-semibold text-[#101828]">{profile.availability}</span>
                </div>
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] p-3">
                  <span className="block text-[11px] uppercase text-[#667085]">Pricing</span>
                  <span className="font-semibold text-[#101828]">
                    {profile.pricingPreference}
                  </span>
                </div>
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] p-3">
                  <span className="block text-[11px] uppercase text-[#667085]">Duration</span>
                  <span className="font-semibold text-[#101828]">
                    {profile.preferredDuration}
                  </span>
                </div>
                <div className="rounded-[10px] border border-[#dbe8f6] bg-[#f8fbff] p-3">
                  <span className="block text-[11px] uppercase text-[#667085]">Work Types</span>
                  <span className="font-semibold text-[#101828]">
                    {profile.workTypes.join(', ')}
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* 08. Professional Links */}
          <section className="dev-box p-4 sm:p-6">
            <h2 className="text-[16px] font-bold text-[#101828] pb-3 mb-4 border-b border-[#dbe8f6]">
              <span className="text-[#2f6bff] mr-2">08.</span>{' '}
              Professional Links
            </h2>

            {editing ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-[13px]">
                <div>
                  <label className="block font-medium text-[#101828] mb-1">GitHub URL</label>
                  <input
                    type="url"
                    value={draft.githubUrl}
                    onChange={(e) => setDraft({ ...draft, githubUrl: e.target.value })}
                    placeholder="https://github.com/..."
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">LinkedIn URL</label>
                  <input
                    type="url"
                    value={draft.linkedinUrl}
                    onChange={(e) => setDraft({ ...draft, linkedinUrl: e.target.value })}
                    placeholder="https://linkedin.com/in/..."
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#101828] mb-1">Portfolio URL</label>
                  <input
                    type="url"
                    value={draft.portfolioUrl}
                    onChange={(e) => setDraft({ ...draft, portfolioUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full dev-input !h-[38px]"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2.5 text-[13px]">
                {getSafeRenderHref(profile.githubUrl) && (
                  <a
                    href={getSafeRenderHref(profile.githubUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dev-btn dev-soft h-[36px] px-3.5 inline-flex items-center gap-2 font-medium"
                  >
                    <Github className="w-4 h-4" />
                    GitHub
                  </a>
                )}
                {getSafeRenderHref(profile.linkedinUrl) && (
                  <a
                    href={getSafeRenderHref(profile.linkedinUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dev-btn dev-soft h-[36px] px-3.5 inline-flex items-center gap-2 font-medium"
                  >
                    <Linkedin className="w-4 h-4 text-[#1457e6]" />
                    LinkedIn
                  </a>
                )}
                {getSafeRenderHref(profile.portfolioUrl) && (
                  <a
                    href={getSafeRenderHref(profile.portfolioUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dev-btn dev-soft h-[36px] px-3.5 inline-flex items-center gap-2 font-medium"
                  >
                    <Globe className="w-4 h-4 text-[#14B8A6]" />
                    Portfolio Website
                  </a>
                )}
                {!getSafeRenderHref(profile.githubUrl) &&
                  !getSafeRenderHref(profile.linkedinUrl) &&
                  !getSafeRenderHref(profile.portfolioUrl) && (
                    <span className="text-[#667085]">No valid links added yet.</span>
                  )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
