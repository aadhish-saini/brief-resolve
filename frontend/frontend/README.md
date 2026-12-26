# Frontend (`frontend/`)

Next.js (App Router) + React + TypeScript + Tailwind CSS frontend for **BriefResolve**, built from the landing page foundation in `../BriefResolve_Landing_Page/`.

## Local Setup

```bash
cd frontend
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run type-check` — Run TypeScript type checking (`tsc --noEmit`)

## Architecture (Public vs. Authenticated Routes)

```text
src/
├── app/
│   ├── (marketing)/          # Public landing page (/)
│   ├── login/                # Canonical Sign In route (/login)
│   ├── register/             # Canonical Registration route (/register)
│   ├── terms/                # Terms of Service placeholder (/terms)
│   ├── privacy/              # Privacy Policy placeholder (/privacy)
│   ├── (app)/                # Authenticated app workspace scaffolds
│   │   ├── dashboard/
│   │   └── projects/
│   │       ├── new/
│   │       └── [id]/
│   │           ├── analysis/
│   │           ├── review/
│   │           ├── questions/
│   │           └── brief/
│   └── reply/[token]/        # Public client reply link scaffold
├── components/
│   ├── landing/              # Full-screen landing page sections & floating cards
│   ├── layout/               # Authenticated app route shell
│   └── ui/                   # Shared BrandLogo & RoutePlaceholder components
├── lib/constants/            # Landing page content data
└── types/                    # Shared TypeScript interfaces
```
