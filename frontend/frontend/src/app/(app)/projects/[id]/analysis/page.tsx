import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

interface AnalysisPageProps {
  params: Promise<{ id: string }>;
}

export default async function AnalysisPage({ params }: AnalysisPageProps) {
  const { id } = await params;
  return (
    <RoutePlaceholder
      eyebrow="AI Analysis"
      title="AI Analysis Results"
      description="Displays extracted Confirmed, Unclear, and Missing requirements linked to exact source quotes from the client message."
      routePath={`/projects/${id}/analysis`}
      backLabel="Create Project"
      backHref="/projects/new"
      nextStepLabel="Requirements Review"
      nextStepHref={`/projects/${id}/review`}
    />
  );
}
