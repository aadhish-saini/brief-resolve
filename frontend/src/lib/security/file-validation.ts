/**
 * Binary magic-byte signature verification for uploaded files.
 * Never trust file extensions or browser-reported Content-Type headers alone.
 */
export function verifyFileSignature(bytes: Uint8Array, declaredMime: string): boolean {
  if (bytes.length < 4) return false;

  const startsWith = (sig: number[]) =>
    sig.every((byte, idx) => bytes[idx] === byte);

  switch (declaredMime) {
    case 'application/pdf':
      // %PDF-
      return startsWith([0x25, 0x50, 0x44, 0x46]);

    case 'image/png':
      // 89 50 4E 47 0D 0A 1A 0A
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    case 'image/jpeg':
      // FF D8 FF
      return startsWith([0xff, 0xd8, 0xff]);

    case 'application/zip':
    case 'application/x-zip-compressed':
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
      // OOXML (.docx, .xlsx) and .zip all start with PK\x03\x04 (or empty/spanned PK headers)
      return (
        startsWith([0x50, 0x4b, 0x03, 0x04]) ||
        startsWith([0x50, 0x4b, 0x05, 0x06]) ||
        startsWith([0x50, 0x4b, 0x07, 0x08])
      );

    case 'application/msword':
    case 'application/vnd.ms-excel':
      // Legacy OLE2 Compound File: D0 CF 11 E0 A1 B1 1A E1
      return startsWith([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

    default:
      return false;
  }
}

export function sanitizeUploadFileName(originalName: string): string {
  const base = originalName.split(/[/\\]/).pop() ?? 'file';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  return cleaned.slice(0, 120) || 'file';
}
