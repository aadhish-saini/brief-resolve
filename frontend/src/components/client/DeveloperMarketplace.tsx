'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Star,
  Users,
} from 'lucide-react';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { MarketplaceDeveloper } from '@/data/developer-profiles';
import { CardGridSkeleton } from '@/components/ui/LoadingPrimitives';

const PAGE_SIZE = 6;

export function DeveloperMarketplace({ projectId }: { projectId?: string }) {
  const {
    marketplaceQuery,
    marketplaceFilters,
    resetMarketplaceFilters,
    marketplacePage,
    setMarketplacePage,
    setMarketplaceFacets,
  } = useClientWorkspace();

  const [developers, setDevelopers] = useState<MarketplaceDeveloper[]>([]);
  const [loading, setLoading] = useState(true);
  const [schemaReady, setSchemaReady] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);
  const triggerRefresh = useCallback(() => setRefreshTick((n) => n + 1), []);

  // Live synchronization: auto-refresh when a developer updates profile/skills/portfolio
  // or when the client returns focus to this tab (no manual reload needed).
  useEffect(() => {
    const onFocus = () => triggerRefresh();
    window.addEventListener('focus', onFocus);

    if (!isSupabaseConfigured()) {
      return () => window.removeEventListener('focus', onFocus);
    }

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel('marketplace-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, triggerRefresh)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'developer_profiles' },
        triggerRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'portfolio_projects' },
        triggerRefresh
      )
      .subscribe();

    return () => {
      window.removeEventListener('focus', onFocus);
      supabase.removeChannel(channel);
    };
  }, [triggerRefresh]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (marketplaceQuery.trim()) params.set('q', marketplaceQuery.trim());
    if (marketplaceFilters.skill) params.set('skill', marketplaceFilters.skill);
    if (marketplaceFilters.experience) params.set('experience', marketplaceFilters.experience);
    if (marketplaceFilters.availability) params.set('availability', marketplaceFilters.availability);
    if (marketplaceFilters.maxRate) params.set('maxRate', marketplaceFilters.maxRate);
    if (marketplaceFilters.location) params.set('location', marketplaceFilters.location);
    if (marketplaceFilters.sortBy) params.set('sortBy', marketplaceFilters.sortBy);

    async function loadRealDevelopers() {
      if (refreshTick === 0) setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`/api/developers?${params.toString()}`, {
          cache: 'no-store',
        });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          schemaReady?: boolean;
          developers?: MarketplaceDeveloper[];
          error?: string;
          message?: string;
        };

        if (!active) return;

        if (!res.ok || !payload.ok) {
          setDevelopers([]);
          setLoadError(payload.error || 'Unable to load registered developers right now.');
          return;
        }

        setSchemaReady(payload.schemaReady !== false);
        setDevelopers(Array.isArray(payload.developers) ? payload.developers : []);
      } catch (err) {
        if (!active) return;
        setDevelopers([]);
        setLoadError(
          err instanceof Error ? err.message : 'Network error loading developers.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    const timer = window.setTimeout(loadRealDevelopers, marketplaceQuery ? 180 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [marketplaceQuery, marketplaceFilters, refreshTick]);

  // Publish dynamic filter facets to the merged top navbar filters (case-insensitive dedupe)
  useEffect(() => {
    const skillMap = new Map<string, string>();
    for (const dev of developers) {
      for (const raw of dev.skills) {
        const cleaned = raw.trim();
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        const existing = skillMap.get(key);
        // Prefer mixed-case casing (e.g. "JavaScript" over "Javascript") when both appear
        if (!existing || (existing === existing.charAt(0).toUpperCase() + existing.slice(1).toLowerCase() && cleaned !== existing)) {
          skillMap.set(key, cleaned);
        }
      }
    }
    const skills = Array.from(skillMap.values()).sort((a, b) => a.localeCompare(b));
    const locations = Array.from(
      new Set(developers.map((d) => d.location.split(',')[0].trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));
    setMarketplaceFacets({ skills, locations });
  }, [developers, setMarketplaceFacets]);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        marketplaceQuery.trim() ||
          marketplaceFilters.skill ||
          marketplaceFilters.experience ||
          marketplaceFilters.availability ||
          marketplaceFilters.maxRate ||
          marketplaceFilters.location
      ),
    [marketplaceQuery, marketplaceFilters]
  );

  const totalPages = Math.max(1, Math.ceil(developers.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(marketplacePage, 1), totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageItems = developers.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 xl:gap-[14px] overflow-hidden">
      {/* 3-Column Real Developer Cards Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden dev-scroll px-0.5">
        {loading ? (
          <CardGridSkeleton
            count={6}
            className="h-full min-h-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 lg:grid-rows-2 gap-3 xl:gap-[17px]"
          />
        ) : loadError ? (
          <div className="dev-box h-full min-h-[220px] grid place-items-center p-8 text-center">
            <div className="max-w-md">
              <h3 className="text-[18px] font-semibold text-[#101828]">
                Could not load developers
              </h3>
              <p className="mt-1 text-[13.5px] text-[#475467]">{loadError}</p>
            </div>
          </div>
        ) : pageItems.length === 0 ? (
          <div className="dev-box h-full min-h-[220px] grid place-items-center p-8 text-center">
            <div className="max-w-md">
              <span className="w-12 h-12 rounded-full bg-[#e1eefe] text-[#2f6bff] grid place-items-center mx-auto mb-3">
                <Users className="w-6 h-6" />
              </span>
              {hasActiveFilters ? (
                <>
                  <h3 className="text-[18px] font-semibold text-[#101828]">
                    No developers match these filters.
                  </h3>
                  <p className="mt-1 text-[13.5px] text-[#475467]">
                    Try clearing your search or widening your filter criteria.
                  </p>
                  <button
                    type="button"
                    onClick={resetMarketplaceFilters}
                    className="mt-3 dev-btn dev-soft h-9 px-4 text-[13px] font-medium"
                  >
                    Clear All Filters
                  </button>
                </>
              ) : (
                <>
                  <h3 className="text-[18px] font-semibold text-[#101828]">
                    No developers have joined BriefResolve yet.
                  </h3>
                  <p className="mt-1 text-[13.5px] text-[#475467]">
                    {schemaReady
                      ? 'Only active, registered Developer accounts appear here. Check back once developers join and publish their profiles.'
                      : 'Execute backend/supabase/schema.sql in your Supabase SQL Editor to enable live developer discovery.'}
                  </p>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="h-full min-h-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 lg:grid-rows-2 gap-3 xl:gap-[17px]">
            {pageItems.map((dev, idx) => (
              <article
                key={dev.id}
                className="dev-card p-4 xl:p-[20px] flex flex-col justify-between gap-2.5 min-h-0 overflow-hidden"
                style={{ animationDelay: `${idx * 0.05}s` }}
              >
                {/* Card Top */}
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="relative shrink-0 dev-ui-noselect">
                      {dev.avatarUrl ? (
                        <img
                          src={dev.avatarUrl}
                          alt={dev.name}
                          className="w-[54px] h-[54px] xl:w-[68px] xl:h-[68px] rounded-full object-cover"
                        />
                      ) : (
                        <span
                          className="w-[54px] h-[54px] xl:w-[68px] xl:h-[68px] rounded-full grid place-items-center text-[18px] xl:text-[22px] font-semibold text-[#101828]"
                          style={{ backgroundColor: dev.accentBg }}
                        >
                          {dev.initials}
                        </span>
                      )}
                      <span
                        className="absolute right-0 bottom-0 w-[13px] h-[13px] rounded-full border-2 border-[#f4f9fe]"
                        style={{ backgroundColor: dev.available ? '#12b76a' : '#f79009' }}
                      />
                    </div>

                    <div className="min-w-0">
                      <h2 className="text-[16px] xl:text-[17px] font-bold text-[#101828] truncate leading-snug">
                        {dev.name}
                      </h2>
                      <p className="text-[13px] text-[#344054] truncate">{dev.role}</p>
                      <p className="text-[12px] text-[#475467] inline-flex items-center gap-1 truncate mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{dev.location}</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 text-[12.5px] xl:text-[13px] leading-snug">
                    {dev.rating !== null && (
                      <p className="inline-flex items-center gap-1 text-[#101828] font-medium whitespace-nowrap">
                        <span>{dev.rating}</span>
                        <Star className="w-3.5 h-3.5 fill-[#fdb022] text-[#fdb022]" />
                        <span className="text-[#475467] font-normal">({dev.reviews})</span>
                      </p>
                    )}
                    {dev.completedProjects !== null && (
                      <p className="text-[#344054] whitespace-nowrap mt-0.5">
                        {dev.completedProjects} Projects
                      </p>
                    )}
                  </div>
                </div>

                {/* Bio */}
                <p className="text-[13px] leading-[1.5] text-[#344054] line-clamp-2">{dev.bio}</p>

                {/* Skill Pills */}
                {dev.skills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 overflow-hidden max-h-[30px] dev-ui-noselect">
                    {dev.skills.slice(0, 4).map((skill) => (
                      <span
                        key={skill}
                        className="dev-soft rounded-[14px] px-2.5 py-[4px] text-[12px] text-[#344054] whitespace-nowrap"
                      >
                        {skill}
                      </span>
                    ))}
                    {dev.skills.length > 4 && (
                      <span className="dev-soft rounded-[14px] px-2 py-[4px] text-[12px] text-[#344054]">
                        +{dev.skills.length - 4}
                      </span>
                    )}
                  </div>
                )}

                {/* Card Footer */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 pt-1 text-[12px] xl:text-[13px]">
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 xl:gap-4 min-w-0 text-[#344054]">
                    {dev.experienceYears > 0 && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Briefcase className="w-3.5 h-3.5 text-[#475467]" />
                        {dev.experienceYears}+ yrs
                      </span>
                    )}
                    {dev.hourlyMin !== null && dev.hourlyMax !== null && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5 text-[#475467]" />${dev.hourlyMin}-${dev.hourlyMax}/hr
                      </span>
                    )}
                    <span
                      className="hidden sm:inline-flex items-center gap-1 whitespace-nowrap font-medium text-[12px]"
                      style={{ color: dev.available ? '#079455' : '#b54708' }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: dev.available ? '#12b76a' : '#f79009' }}
                      />
                      {dev.available ? 'Available Now' : 'Busy'}
                    </span>
                  </div>

                  <Link
                    href={`/client/developers/${dev.id}${projectId ? `?project=${encodeURIComponent(projectId)}` : ''}`}
                    className="dev-btn dev-soft h-[32px] px-3 text-[12.5px] font-medium whitespace-nowrap shrink-0 inline-flex items-center"
                  >
                    View Profile
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Count & Pagination Bar */}
      <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-0.5 pt-0.5 dev-ui-noselect">
        <span className="text-[13.5px] xl:text-[15px] text-[#344054]">
          {developers.length > 0
            ? `Showing ${startIdx + 1} to ${Math.min(startIdx + PAGE_SIZE, developers.length)} of ${developers.length} registered developers`
            : 'Showing 0 developers'}
        </span>

        <nav aria-label="Developer pagination" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setMarketplacePage(Math.max(1, safePage - 1))}
            aria-label="Previous page"
            className="dev-box dev-btn w-[34px] h-[34px] xl:w-[36px] xl:h-[36px] grid place-items-center disabled:opacity-45"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pNum) => (
            <button
              key={pNum}
              type="button"
              onClick={() => setMarketplacePage(pNum)}
              aria-current={pNum === safePage ? 'page' : undefined}
              className={`dev-box dev-btn w-[34px] h-[34px] xl:w-[36px] xl:h-[36px] grid place-items-center text-[13px] font-medium ${
                pNum === safePage ? 'dev-blue' : ''
              }`}
            >
              {pNum}
            </button>
          ))}

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setMarketplacePage(Math.min(totalPages, safePage + 1))}
            aria-label="Next page"
            className="dev-box dev-btn w-[34px] h-[34px] xl:w-[36px] xl:h-[36px] grid place-items-center disabled:opacity-45"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </nav>
      </footer>
    </div>
  );
}
