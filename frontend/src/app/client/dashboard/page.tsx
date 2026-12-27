import { DeveloperMarketplace } from '@/components/client/DeveloperMarketplace';

export default async function ClientHomePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  return <DeveloperMarketplace projectId={(await searchParams).project} />;
}
