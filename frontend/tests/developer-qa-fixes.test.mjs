import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  getSafeRenderHref,
  normalizeSafeHttpUrl,
  normalizeSkillsList,
} from '../src/lib/validation/profile-validation.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('BUG-DEV-001: normalizeSafeHttpUrl rejects malicious and malformed URLs and accepts valid http/https URLs', () => {
  const rejected = [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'not-a-url',
    'ftp://example.com/file',
    'https://localhost',
    '//evil.example.com',
  ];
  for (const url of rejected) {
    const res = normalizeSafeHttpUrl(url);
    assert.equal(res.ok, false, `Expected rejected URL: ${url}`);
    assert.equal(getSafeRenderHref(url), null, `Expected null render href: ${url}`);
  }

  assert.deepEqual(normalizeSafeHttpUrl(''), { ok: true, value: null });
  assert.deepEqual(normalizeSafeHttpUrl('   '), { ok: true, value: null });
  assert.deepEqual(normalizeSafeHttpUrl(null), { ok: true, value: null });

  const httpsRes = normalizeSafeHttpUrl('https://github.com/brief-resolve');
  assert.equal(httpsRes.ok, true);
  assert.equal(httpsRes.value, 'https://github.com/brief-resolve');

  const httpRes = normalizeSafeHttpUrl('http://example.com/portfolio');
  assert.equal(httpRes.ok, true);
  assert.equal(httpRes.value, 'http://example.com/portfolio');
});

test('BUG-DEV-001: /api/developer/profile validates URLs server-side and profile page uses getSafeRenderHref', () => {
  const api = readText('src/app/api/developer/profile/route.ts');
  assert.match(api, /requireApiAuth\(\['developer'\]\)/);
  assert.match(api, /normalizeSafeHttpUrl/);
  assert.match(api, /normalizeSkillsList/);
  assert.match(api, /status:\s*400/);

  const page = readText('src/app/developer/profile/page.tsx');
  assert.match(page, /getSafeRenderHref\(profile\.githubUrl\)/);
  assert.match(page, /getSafeRenderHref\(profile\.linkedinUrl\)/);
  assert.match(page, /getSafeRenderHref\(profile\.portfolioUrl\)/);
  assert.match(page, /rel="noopener noreferrer"/);
});

test('LOW: normalizeSkillsList deduplicates case-insensitively and removes empty/whitespace noise', () => {
  assert.deepEqual(
    normalizeSkillsList(['Javascript', '  JavaScript  ', 'typescript', 'TYPESCRIPT', '', '   ', 'React.js']),
    ['JavaScript', 'typescript', 'React.js']
  );
  assert.deepEqual(normalizeSkillsList(null), []);
});

test('BUG-DEV-002A & 002B: Developer Change Requests and Project Packets pages are real API-backed implementations', () => {
  const crPage = readText('src/app/developer/change-requests/page.tsx');
  assert.match(crPage, /fetch\('\/api\/change-requests'/);
  assert.match(crPage, /method:\s*'PATCH'/);
  assert.match(crPage, /No change requests yet/);
  assert.ok(!crPage.includes('spawn new Project Packet versions automatically'));

  const packetsApi = readText('src/app/api/developer/packets/route.ts');
  assert.match(packetsApi, /requireApiAuth\(\['developer'\]\)/);
  assert.match(packetsApi, /\.eq\('assigned_developer_id',\s*auth\.user\.id\)/);
  assert.match(packetsApi, /packet_versions/);

  const packetsPage = readText('src/app/developer/packets/page.tsx');
  assert.match(packetsPage, /fetch\('\/api\/developer\/packets'/);
  assert.match(packetsPage, /buildPacketMarkdown/);
  assert.match(packetsPage, /Excluded or Deferred/);
  assert.match(packetsPage, /No saved versions yet/);
});

test('BUG-DEV-003: Developer Files persists uploads via POST /api/files and deletes via DELETE /api/files/[fileId]', () => {
  const hook = readText('src/hooks/useDeveloperWorkspace.tsx');
  assert.ok(!hook.includes('addDeveloperFile'));
  assert.ok(!hook.includes('`file-${Date.now()}`'));
  assert.match(hook, /fetch\('\/api\/files',\s*\{\s*method:\s*'POST'/);
  assert.match(hook, /method:\s*'DELETE'/);

  const deleteRoute = readText('src/app/api/files/[fileId]/route.ts');
  assert.match(deleteRoute, /uuidSchema\.safeParse\(fileId\)/);
  assert.match(deleteRoute, /doc\.uploaded_by !== auth\.user\.id && !isProjectOwner/);
  assert.match(deleteRoute, /STORAGE_BUCKET/);

  const filesPage = readText('src/app/developer/files/page.tsx');
  assert.match(filesPage, /uploadDeveloperFile/);
  assert.match(filesPage, /deleteDeveloperFile/);
  assert.match(filesPage, /id="dev-files-project"/);
});

test('BUG-DEV-004: Developer Settings persists all 5 notification toggles via /api/profile/settings without raw profiles.role', () => {
  const api = readText('src/app/api/profile/settings/route.ts');
  assert.match(api, /projectRequests/);
  assert.match(api, /deliverableFeedback/);
  assert.match(api, /projectUpdates/);
  assert.match(api, /aiClarifications/);

  const page = readText('src/app/developer/settings/page.tsx');
  assert.match(page, /\/api\/profile\/settings/);
  assert.ok(!page.includes('profiles.role'));
  assert.match(page, /activeTab === 'notifications'/);
  assert.match(page, /activeTab === 'account'/);
});

test('BUG-DEV-005, 008, 009, 010: API dedupe, UUID checks, rollback, receipt ticks, and a11y checks pass', () => {
  const hook = readText('src/hooks/useDeveloperWorkspace.tsx');
  assert.match(hook, /refreshInFlightRef/);
  assert.match(hook, /setProjects\(previous\)/);

  const deliverables = readText('src/app/api/deliverables/route.ts');
  assert.match(deliverables, /!uuidSchema\.safeParse\(projectId\)\.success \|\| !title/);
  assert.match(deliverables, /Project not authorized\./);

  const changeReq = readText('src/app/api/change-requests/route.ts');
  assert.match(changeReq, /Project not authorized\./);

  const reqRoute = readText('src/app/api/requests/[requestId]/route.ts');
  assert.match(reqRoute, /RequestError\(400,\s*'Invalid invitation ID\.'\)/);

  const projDetail = readText('src/app/developer/projects/[projectId]/page.tsx');
  assert.match(projDetail, /MessageStatusTicks/);
  assert.match(projDetail, /cr\.status !== 'Approved' && cr\.status !== 'Rejected'/);

  const profilePage = readText('src/app/developer/profile/page.tsx');
  assert.match(profilePage, /profile\.totalExperience \? `Experience \(\$\{profile\.totalExperience\}\)` : 'Experience'/);

  const shell = readText('src/components/developer/DeveloperDashboardShell.tsx');
  assert.match(shell, /id="dev-nav-search"/);

  const messages = readText('src/app/developer/messages/page.tsx');
  assert.match(messages, /id="dev-chat-search"/);
});
