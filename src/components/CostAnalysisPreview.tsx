import { ArrowDown, Database, Gauge, Zap } from "lucide-react";

export function CostAnalysisPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[580px]" aria-label="Illustrative cost analysis demo">
      <div className="absolute -inset-8 rounded-full bg-[#6366F1]/10 blur-3xl" aria-hidden="true" />
      <div className="surface relative overflow-hidden rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.32)]">
        <div className="flex items-center justify-between border-b border-[#263247] px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
          </div>
          <span className="rounded-full border border-[#263247] bg-[#080D19] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
            Demo data
          </span>
        </div>

        <div className="grid gap-5 p-5 sm:grid-cols-[1fr_1.15fr] sm:p-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#94A3B8]">Workload</p>
            <div className="mt-3 space-y-2.5">
              {["Support chat", "Ticket triage", "Weekly summary"].map((name, index) => (
                <div
                  key={name}
                  className="flex items-center justify-between rounded-lg border border-[#263247] bg-[#080D19]/60 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <Database aria-hidden="true" size={14} className="text-[#818CF8]" />
                    <span className="text-xs text-[#F8FAFC]">{name}</span>
                  </div>
                  <span className="text-[10px] text-[#94A3B8]">{["2.0k", "800", "150"][index]}/mo</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#263247] bg-[#080D19]/70 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#94A3B8]">Analysis</p>
              <Gauge aria-hidden="true" size={16} className="text-[#10B981]" />
            </div>
            <div className="mt-5 space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">Model fit</span>
                  <span className="font-medium text-[#F8FAFC]">3 alternatives</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#263247]">
                  <div className="h-full w-[72%] rounded-full bg-[#6366F1]" />
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">Caching eligible</span>
                  <span className="font-medium text-[#10B981]">Yes</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#263247]">
                  <div className="h-full w-[58%] rounded-full bg-[#10B981]" />
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="text-[#94A3B8]">Batch eligible</span>
                  <span className="font-medium text-[#F59E0B]">Partial</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#263247]">
                  <div className="h-full w-[36%] rounded-full bg-[#F59E0B]" />
                </div>
              </div>
            </div>
            <div className="mt-5 flex items-center gap-2 rounded-lg border border-[#10B981]/20 bg-[#10B981]/5 px-3 py-2.5">
              <Zap aria-hidden="true" size={14} className="text-[#10B981]" />
              <span className="text-xs text-[#CBD5E1]">Savings paths identified</span>
              <ArrowDown aria-hidden="true" size={13} className="ml-auto text-[#10B981]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
