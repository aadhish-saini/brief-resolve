import { BrandLogo } from '@/components/ui/BrandLogo';
import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] flex flex-col">
      <header className="w-full px-6 md:px-12 h-16 flex items-center border-b border-[#E2E8F0] bg-white">
        <BrandLogo href="/" />
      </header>
      <main className="flex-1 flex items-center justify-center p-4">
        <RoutePlaceholder
          eyebrow="Legal Placeholder"
          title="Privacy Policy"
          description="This is a placeholder route for BriefResolve's Privacy Policy. Publish your approved privacy and data-handling policy here prior to production launch."
          routePath="/privacy"
          backLabel="Back to Registration"
          backHref="/register"
        />
      </main>
    </div>
  );
}
