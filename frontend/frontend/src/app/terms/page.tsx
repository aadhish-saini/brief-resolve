import { BrandLogo } from '@/components/ui/BrandLogo';
import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

export default function TermsPage() {
  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] flex flex-col">
      <header className="w-full px-6 md:px-12 h-16 flex items-center border-b border-[#E2E8F0] bg-white">
        <BrandLogo href="/" />
      </header>
      <main className="flex-1 flex items-center justify-center p-4">
        <RoutePlaceholder
          eyebrow="Legal Placeholder"
          title="Terms of Service"
          description="This is a placeholder route for BriefResolve's Terms of Service. Publish your approved legal terms here prior to production launch."
          routePath="/terms"
          backLabel="Back to Registration"
          backHref="/register"
        />
      </main>
    </div>
  );
}
