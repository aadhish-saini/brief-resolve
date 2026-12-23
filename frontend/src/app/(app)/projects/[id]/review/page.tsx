import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

interface ReviewPageProps {
  params: Promise<{ id: string }>;
}

export default async function ReviewPage({ params }: ReviewPageProps) {
  const { id } = await params;
  return (
    <RoutePlaceholder
      eyebrow="Human Approval"
      title="Requirements Review"
      description="Scaffold route where the project lead edits, verifies, and signs off on proposed requirements before generating client questions."
      routePath={`/projects/${id}/review`}
      backLabel="AI Analysis"
      backHref={`/projects/${id}/analysis`}
      nextStepLabel="Clarification Questions"
      nextStepHref={`/projects/${id}/questions`}
    />
  );
}
