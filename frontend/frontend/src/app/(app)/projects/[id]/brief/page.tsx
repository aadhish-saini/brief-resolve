import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

interface BriefPageProps {
  params: Promise<{ id: string }>;
}

export default async function BriefPage({ params }: BriefPageProps) {
  const { id } = await params;
  return (
    <RoutePlaceholder
      eyebrow="Output"
      title="Final Project Brief"
      description="Scaffold route for the verified, approved, and exportable project brief generated once blocking decisions are resolved."
      routePath={`/projects/${id}/brief`}
      backLabel="Clarification Questions"
      backHref={`/projects/${id}/questions`}
      nextStepLabel="Preview Client Reply"
      nextStepHref="/reply/demo-token"
    />
  );
}
