import { RoutePlaceholder } from '@/components/ui/RoutePlaceholder';

export default function DashboardPage() {
  return (
    <RoutePlaceholder
      eyebrow="Authenticated App"
      title="Workspace Dashboard"
      description="Clean entry scaffold for the authenticated BriefResolve dashboard, separate from the public landing page."
      routePath="/dashboard"
      nextStepLabel="Create Project Scaffold"
      nextStepHref="/projects/new"
    />
  );
}
