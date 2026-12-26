import { GitPullRequest } from 'lucide-react';

export default function DeveloperChangeRequestsPage() {
  return (
    <div className="rounded-[16px] bg-white border border-[#E2E8F0] p-8">
      <GitPullRequest className="w-7 h-7 text-[#14B8A6] mb-3" />
      <h1 className="font-display text-[24px] font-semibold text-[#172B4D]">Change Requests</h1>
      <p className="mt-2 text-[14px] text-[#64748B] max-w-xl">
        Review and respond to client change requests for assigned projects. Approved requests spawn
        new Project Packet versions automatically.
      </p>
    </div>
  );
}
