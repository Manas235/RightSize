/**
 * Interactive-style LLM Cost Audit visual for the Rightsize hero.
 * Zero external dependencies, GPU-composited CSS animations, full dark/light contrast,
 * grounded directly in real catalog models and sequential non-double-counting levers.
 */

const LEVERS = [
  { label: "01 · Model switch", detail: "GPT-6.3 Astra → Haiku 5.5", delta: "-$2,833", width: "92%", color: "#ef5a3c" },
  { label: "02 · Smart routing", detail: "30% easy → Ministral 3B", delta: "-$1.92", width: "36%", color: "#3ec0bb" },
  { label: "03 · Batch / off-peak", detail: "24h async traffic", delta: "-$9.20", width: "48%", color: "#f59e0b" },
  { label: "04 · Prompt caching", detail: "Repeated system prefix", delta: "-$10.03", width: "54%", color: "#3ec0bb" },
];

export function HeroFinOpsVisual() {
  return (
    <div
      className="relative mx-auto w-full max-w-[580px]"
      aria-label="Illustrative Rightsize LLM cost audit showing spend dropping from $2,883/mo to $29.25/mo across four sequential levers"
    >
      {/* Subtle ambient spotlights */}
      <div
        className="rs-glow-live pointer-events-none absolute -right-8 -top-8 h-56 w-56 rounded-full bg-[#ef5a3c]/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="rs-glow-live pointer-events-none absolute -bottom-10 -left-8 h-56 w-56 rounded-full bg-[#3ec0bb]/18 blur-3xl"
        style={{ animationDelay: "2s" }}
        aria-hidden="true"
      />

      {/* Main Dark Charcoal Audit Console */}
      <div className="rs-anim-up rs-delay-2 relative overflow-hidden rounded-[8px] border border-white/12 bg-[#17191d] text-[#f4f2ea] shadow-[0_28px_70px_-20px_rgba(20,20,20,0.5)]">
        {/* Console Window Bar */}
        <div className="flex items-center justify-between border-b border-white/10 bg-black/25 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="rs-pulse-dot h-2 w-2 rounded-full bg-[#3ec0bb]" aria-hidden="true" />
            <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#3ec0bb]">
              Sample Audit · Deterministic Engine
            </span>
          </div>
          <span className="rounded-[2px] border border-white/15 bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#f4f2ea]/70">
            2 Workloads · 240k req/mo
          </span>
        </div>

        {/* Before -> After Headline Comparison */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-white/10 px-5 py-5 sm:px-6">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#f4f2ea]/55">
              Current monthly bill
            </p>
            <p className="rs-serif mt-1 text-2xl text-[#f4f2ea]/75 line-through decoration-[#ef5a3c]/80 sm:text-3xl">
              $2,883
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#f4f2ea]/55">
              GPT-6.3 Astra · all traffic
            </p>
          </div>

          <div
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#ef5a3c]/40 bg-[#ef5a3c]/15 font-mono text-sm font-bold text-[#ef5a3c]"
            aria-hidden="true"
          >
            →
          </div>

          <div className="text-right">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#3ec0bb]">
              Optimized plan
            </p>
            <p className="rs-serif mt-1 text-3xl text-[#f4f2ea] sm:text-4xl">
              $29.25<span className="font-mono text-xs text-[#f4f2ea]/55">/mo</span>
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#3ec0bb]">
              Quality floor verified ✓
            </p>
          </div>
        </div>

        {/* Sequential 4-Lever Waterfall Rows */}
        <div className="space-y-3.5 px-5 py-5 sm:px-6">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#f4f2ea]/60">
              Sequential lever breakdown (zero double-counting)
            </p>
            <span className="font-mono text-[10px] text-[#f4f2ea]/50">Order fixed</span>
          </div>

          {LEVERS.map((lever, idx) => (
            <div key={lever.label} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <div className="min-w-0 truncate">
                  <span className="font-mono font-semibold text-[#f4f2ea]">{lever.label}</span>
                  <span className="ml-2 hidden text-[#f4f2ea]/55 sm:inline">{lever.detail}</span>
                </div>
                <span className="shrink-0 font-mono font-bold text-[#ef5a3c]">{lever.delta}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="rs-bar-anim h-full rounded-full"
                  style={{
                    width: lever.width,
                    backgroundColor: lever.color,
                    animationDelay: `${180 + idx * 90}ms`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Routing Split + Quality Tier Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-black/25 px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded-[2px] bg-[#3ec0bb]/15 px-2 py-0.5 text-[#3ec0bb]">
              70% Claude Haiku 5.5
            </span>
            <span className="rounded-[2px] bg-white/10 px-2 py-0.5 text-[#f4f2ea]/85">
              30% Ministral 3 3B
            </span>
          </div>
          <span className="font-mono text-[10.5px] text-[#f4f2ea]/55">
            +20% Meterline → $23.40/mo
          </span>
        </div>
      </div>

      {/* Docked Coral Annual Savings Ribbon (Zero Overlap with Console Rows) */}
      <div className="rs-float mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-[6px] bg-[#ef5a3c] px-5 py-3.5 text-white shadow-[0_18px_40px_-14px_rgba(239,90,60,0.55)]">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/85">
            Annual savings · Demo workload
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-white/90">
            -99% spend · exact official public list prices
          </p>
        </div>
        <p className="rs-serif text-2xl leading-none sm:text-3xl">$34,247 / yr</p>
      </div>
    </div>
  );
}
