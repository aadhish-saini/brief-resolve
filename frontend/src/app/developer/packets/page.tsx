import { FileText } from 'lucide-react';

export default function DeveloperPacketsPage() {
  return (
    <div className="rounded-[16px] bg-white border border-[#E2E8F0] p-8">
      <FileText className="w-7 h-7 text-[#14B8A6] mb-3" />
      <h1 className="font-display text-[24px] font-semibold text-[#172B4D]">Project Packets</h1>
      <p className="mt-2 text-[14px] text-[#64748B] max-w-xl">
        Approved and shared Project Packets from your assigned projects will appear here with full
        version history.
      </p>
    </div>
  );
}
