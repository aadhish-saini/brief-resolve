/**
 * Shared URL validation and skill normalization helpers for Developer profiles.
 * Used identically on frontend and backend so malicious/malformed URLs are never
 * persisted or rendered as executable links.
 */

export function normalizeSafeHttpUrl(raw: string | null | undefined): {
  ok: true;
  value: string | null;
} | {
  ok: false;
  error: string;
} {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const trimmed = String(raw).trim();
  if (!trimmed) return { ok: true, value: null };

  if (trimmed.length > 500) {
    return { ok: false, error: 'URL must be 500 characters or fewer.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Enter a complete URL starting with https:// or http://.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return { ok: false, error: 'Enter a valid web address with a domain name.' };
  }

  return { ok: true, value: parsed.toString() };
}

/**
 * Safe rendering guard: returns a validated http/https URL or null so
 * legacy malformed database records can never become clickable script links.
 */
export function getSafeRenderHref(raw: string | null | undefined): string | null {
  const result = normalizeSafeHttpUrl(raw);
  return result.ok ? result.value : null;
}

/**
 * Trims, removes empties, and deduplicates skills case-insensitively while
 * preserving the preferred mixed-case display form (e.g. "JavaScript" over "javascript").
 */
export function normalizeSkillsList(items: Array<string | null | undefined> | null | undefined): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Map<string, string>();
  for (const raw of items) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned || cleaned.length > 60) continue;
    const key = cleaned.toLowerCase();
    const existing = seen.get(key);
    const isMixedCase = cleaned !== cleaned.toLowerCase() && cleaned !== cleaned.toUpperCase();
    const existingIsSimple =
      existing !== undefined &&
      existing === existing.charAt(0).toUpperCase() + existing.slice(1).toLowerCase();
    if (!existing || (existingIsSimple && isMixedCase && cleaned !== existing)) {
      seen.set(key, cleaned);
    }
  }
  return Array.from(seen.values());
}
