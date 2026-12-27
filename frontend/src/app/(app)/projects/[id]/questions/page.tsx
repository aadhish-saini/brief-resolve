import { redirect } from 'next/navigation';
import { uuidSchema } from '@/lib/validation/api-schemas';

export default async function ProjectEntry({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) redirect('/client/projects');
  redirect(`/client/projects/${id}?tab=clarification`);
}
