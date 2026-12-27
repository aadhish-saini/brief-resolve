import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import path from 'node:path';

const isProd = process.env.NODE_ENV === 'production';
const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() || '';
const clerkDomain = Buffer.from(clerkKey.replace(/^pk_(?:test|live)_/, ''), 'base64').toString('utf8').replace(/\$$/, '');
const clerkOrigin = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(clerkDomain) ? `https://${clerkDomain}` : '';
const clerkScripts = clerkOrigin ? ` ${clerkOrigin} https://challenges.cloudflare.com https://*.protect.clerk.com` : '';
const clerkConnect = clerkOrigin ? ` ${clerkOrigin} https://*.protect.clerk.com:*` : '';
const clerkFrames = clerkOrigin ? ' https://challenges.cloudflare.com https://*.protect.clerk.com' : '';
const clerkImages = clerkOrigin ? ' https://img.clerk.com' : '';

// CSP compatible with Next.js 15, Supabase Auth/REST/Realtime/Storage, Google avatars, hCaptcha, and optional Clerk
const cspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://js.hcaptcha.com https://*.hcaptcha.com" + (isProd ? '' : " 'unsafe-eval'") + clerkScripts,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hcaptcha.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.supabase.co https://lh3.googleusercontent.com https://avatars.githubusercontent.com https://*.hcaptcha.com" + clerkImages,
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://hcaptcha.com https://*.hcaptcha.com" + clerkConnect,
  "frame-src 'self' https://newassets.hcaptcha.com https://*.hcaptcha.com" + clerkFrames,
  "worker-src 'self' blob:",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: cspDirectives },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ...(isProd
    ? [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload',
        },
      ]
    : []),
];

export default function nextConfig(phase: string): NextConfig {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    // Isolate `next dev` (.next-dev) from `next build` / `next start` (.next)
    // so concurrent builds or cache cleanups never corrupt a running dev server.
    distDir: isDevServer ? '.next-dev' : '.next',
    outputFileTracingRoot: path.join(__dirname),
    images: {
      unoptimized: true,
      remotePatterns: [
        { protocol: 'https', hostname: '**.supabase.co' },
        { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
        { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      ],
    },
    experimental: {
      optimizePackageImports: ['lucide-react'],
    },
    async headers() {
      return [
        {
          source: '/:path*',
          headers: securityHeaders,
        },
      ];
    },
  };
}
