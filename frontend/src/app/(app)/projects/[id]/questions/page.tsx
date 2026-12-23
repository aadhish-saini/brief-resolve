import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

interface QuestionsPageProps {
  params: Promise<{ id: string }>;
}

export default async function QuestionsPage({ params }: QuestionsPageProps) {
  const { id } = await params;
  return (
    <RoutePlaceholder
      eyebrow="Clarifications"
      title="Clarification Questions"
      description="Scaffold route for prioritizing blocking questions and generating expiring client reply links."
      routePath={`/projects/${id}/questions`}
      backLabel="Requirements Review"
      backHref={`/projects/${id}/review`}
      nextStepLabel="Final Project Brief"
      nextStepHref={`/projects/${id}/brief`}
    />
  );
}
