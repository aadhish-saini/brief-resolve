import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

export default function NewProjectPage() {
  return (
    <RoutePlaceholder
      eyebrow="Project Intake"
      title="Create Project"
      description="Scaffold route for pasting a raw client message and triggering AI requirement extraction through your backend and ai/ pipeline."
      routePath="/projects/new"
      backLabel="Dashboard"
      backHref="/dashboard"
      nextStepLabel="AI Analysis Results"
      nextStepHref="/projects/demo/analysis"
    />
  );
}
