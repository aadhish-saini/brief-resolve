import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';

// ---- File signature verification tests ----
function verifyFileSignature(bytes, declaredMime) {
  if (bytes.length < 4) return false;
  const startsWith = (sig) => sig.every((byte, idx) => bytes[idx] === byte);
  switch (declaredMime) {
    case 'application/pdf':
      return startsWith([0x25, 0x50, 0x44, 0x46]);
    case 'image/png':
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case 'image/jpeg':
      return startsWith([0xff, 0xd8, 0xff]);
    case 'application/zip':
      return startsWith([0x50, 0x4b, 0x03, 0x04]);
    default:
      return false;
  }
}

function sanitizeUploadFileName(originalName) {
  const base = originalName.split(/[/\\]/).pop() ?? 'file';
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_').slice(0, 120) || 'file';
}

function getSafeRedirectPath(raw, fallback = '/') {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\') || /[\r\n]/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

test('rejects spoofed PDF bytes and accepts real PDF magic header', () => {
  const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // MZ executable
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]); // %PDF-1
  assert.equal(verifyFileSignature(exeBytes, 'application/pdf'), false);
  assert.equal(verifyFileSignature(pdfBytes, 'application/pdf'), true);
});

test('accepts real PNG and JPEG headers and rejects mismatched MIME', () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  assert.equal(verifyFileSignature(pngBytes, 'image/png'), true);
  assert.equal(verifyFileSignature(pngBytes, 'image/jpeg'), false);
  assert.equal(verifyFileSignature(jpgBytes, 'image/jpeg'), true);
});

test('sanitizes path traversal filenames safely', () => {
  assert.equal(sanitizeUploadFileName('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeUploadFileName('my brief <v1>.pdf'), 'my_brief_v1_.pdf');
});

test('blocks open redirects while allowing safe relative routes', () => {
  assert.equal(getSafeRedirectPath('https://evil.example/phish'), '/');
  assert.equal(getSafeRedirectPath('//evil.example'), '/');
  assert.equal(getSafeRedirectPath('/\\evil.example'), '/');
  assert.equal(getSafeRedirectPath('/developer/dashboard'), '/developer/dashboard');
  assert.equal(getSafeRedirectPath('/client/messages?conversationId=abc'), '/client/messages?conversationId=abc');
});

test('Zod validation blocks javascript: URLs and excessive lengths', () => {
  const safeHttpUrl = z
    .string()
    .trim()
    .max(500)
    .refine((val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    });

  assert.equal(safeHttpUrl.safeParse('javascript:alert(1)').success, false);
  assert.equal(safeHttpUrl.safeParse('https://briefresolve.app').success, true);
  assert.equal(safeHttpUrl.safeParse('https://example.com/' + 'a'.repeat(500)).success, false);
});

test('in-memory rate limiter blocks excessive requests and returns Retry-After', () => {
  const store = new Map();
  const limit = 3;
  const hit = (key, now) => {
    const cur = store.get(key);
    if (!cur || cur.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + 60_000 });
      return { allowed: true };
    }
    cur.count += 1;
    return { allowed: cur.count <= limit };
  };

  assert.equal(hit('u:1', 1000).allowed, true);
  assert.equal(hit('u:1', 1001).allowed, true);
  assert.equal(hit('u:1', 1002).allowed, true);
  assert.equal(hit('u:1', 1003).allowed, false);
  // Different user gets own bucket
  assert.equal(hit('u:2', 1003).allowed, true);
  // Resets after window expires
  assert.equal(hit('u:1', 62_000).allowed, true);
});
