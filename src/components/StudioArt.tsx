/**
 * Custom zero-dependency SVG line-art illustrations in the Longhand studio
 * visual grammar: ribbed tubes, coral motor housings (#ef5a3c), teal joints
 * (#3ec0bb), marching dashed flight paths, and warm paper cards.
 */

export function DrawnPlus() {
  return (
    <span className="rs-plus" aria-hidden="true">
      <svg viewBox="0 0 40 40" className="h-auto w-full overflow-visible">
        <path d="M6 21C14 19.6 26 19 35 18.4" pathLength={1} />
        <path d="M21 5C20 15 19.8 26 21.4 36" pathLength={1} />
      </svg>
    </span>
  );
}

export function HeroBgArt() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 1440 760"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path className="rs-dash rs-march" d="M210 660C420 595 620 560 780 470S1100 280 1480 250" />
      <path className="rs-dash rs-march" d="M490 800C540 680 630 570 760 490" />

      {/* Left pneumatic tube + coral actuator + spare pen */}
      <g className="rs-line-art hidden md:block">
        <path d="M-30 680H68" className="rs-tube-o" strokeWidth={22} />
        <path d="M-30 680H68" className="rs-tube-f" strokeWidth={17} />
        <path d="M-30 680H68" className="rs-tube-r" strokeWidth={17} strokeDasharray="1.4 6" />
        <rect x={62} y={664} width={54} height={32} rx={16} className="rs-f-card" />
        <circle cx={78} cy={680} r={1.8} fill="var(--rs-line)" stroke="none" />
        <circle cx={85} cy={680} r={1.8} fill="var(--rs-line)" stroke="none" />
        <circle cx={92} cy={680} r={1.8} fill="var(--rs-line)" stroke="none" />
        <path d="M116 680C144 680 154 668 160 648" strokeWidth={16} className="rs-tube-o" />
        <path d="M116 680C144 680 154 668 160 648" strokeWidth={12} className="rs-tube-f" />
        <g transform="translate(160 644) rotate(-28)">
          <rect x={-10} y={-8} width={20} height={16} rx={4} className="rs-f-acc" />
          <path d="M10 0H58" strokeWidth={9} />
          <path d="M10 0H58" strokeWidth={5.5} stroke="var(--rs-card)" />
          <path d="M58 -3.4L68 0L58 3.4Z" fill="var(--rs-line)" stroke="none" />
        </g>
      </g>

      {/* Teal reservoir bottle */}
      <g className="rs-line-art hidden lg:block" transform="translate(290 628)">
        <path d="M-38 68V18C-38 6 -28 0 -16 0H16C28 0 38 6 38 18V68Z" className="rs-f-card" />
        <path d="M-36 68V34C-18 40 -2 28 18 34C28 37 34 36 36 35V68Z" className="rs-f-sec" stroke="none" />
        <path d="M-38 68V18C-38 6 -28 0 -16 0H16C28 0 38 6 38 18V68" />
        <rect x={-15} y={-14} width={30} height={14} rx={2} className="rs-f-acc" />
        <rect x={-24} y={40} width={48} height={18} rx={2} className="rs-f-card" />
        <path d="M-16 49H16" className="rs-thin" />
      </g>
      <path className="rs-tube-o hidden lg:block" d="M290 614C290 584 214 598 166 646" strokeWidth={14} fill="none" />
      <path className="rs-tube-f hidden lg:block" d="M290 614C290 584 214 598 166 646" strokeWidth={10} fill="none" />
    </svg>
  );
}

export function HeroAuditStage() {
  return (
    <svg
      viewBox="0 -40 720 560"
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label="Illustration of a studio drafting arm auditing an LLM API bill across providers, showing spend reduced by 88 percent"
    >
      <defs>
        <filter id="rs-stage-shadow" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx={0} dy={10} stdDeviation={10} floodColor="#14130f" floodOpacity={0.16} />
        </filter>
      </defs>

      {/* Stacked Provider Pricing Cards on Right */}
      <g className="hidden sm:block">
        {[
          { label: "OPENAI", sub: "GPT-6.3 · $8 / $40", y: 26, x: 472, r: 8, cls: "rs-f-acc" },
          { label: "ANTHROPIC", sub: "Haiku 5.5 · $0.10 / $0.50", y: 108, x: 454, r: 2, cls: "rs-f-sec" },
          { label: "DEEPSEEK", sub: "V4.1 Flash · $0.18 / $0.72", y: 192, x: 444, r: -4, cls: "rs-f-acc" },
        ].map((env) => (
          <g key={env.label} transform={`translate(${env.x} ${env.y}) rotate(${env.r})`} filter="url(#rs-stage-shadow)">
            <rect width={220} height={126} rx={2} fill="#fbf8f1" stroke="rgba(0,0,0,0.1)" />
            <rect x={170} y={14} width={34} height={42} fill="#ffffff" stroke="rgba(0,0,0,0.12)" strokeDasharray="2 2" />
            <rect x={175} y={19} width={24} height={32} className={env.cls} />
            <text x={20} y={44} fill="#1f2b5c" fontSize={10} fontWeight={700} letterSpacing="0.16em">
              {env.label}
            </text>
            <text x={20} y={72} fill="#1c1c1e" fontSize={12.5} fontFamily="monospace">
              {env.sub}
            </text>
            <path d="M20 92H142" stroke="rgba(28,28,30,0.18)" strokeWidth={1.2} />
            <text x={20} y={110} fill="#5b5954" fontSize={10}>
              Official list rate · verified
            </text>
          </g>
        ))}
      </g>

      {/* Main Tilted Open Envelope & Audited Cost Sheet */}
      <g transform="translate(86 116) rotate(-4.5)" filter="url(#rs-stage-shadow)">
        <path d="M0 72L186 -26L372 72Z" fill="#f0eee7" stroke="rgba(0,0,0,0.14)" strokeWidth={1} />
        <rect y={72} width={372} height={240} fill="#e8e6de" />

        {/* Crisp White Audit Letter Rising Out */}
        <rect x={24} y={-88} width={324} height={290} fill="#ffffff" stroke="rgba(0,0,0,0.08)" />
        <rect x={34} y={-78} width={304} height={270} fill="none" stroke="#1f2b5c" strokeWidth={2} />
        <text x={186} y={-50} textAnchor="middle" fill="#1f2b5c" fontSize={11.5} letterSpacing="0.22em" className="rs-serif">
          RIGHTSIZE AUDIT
        </text>
        <line x1={58} y1={-36} x2={314} y2={-36} stroke="rgba(28,28,30,0.14)" strokeDasharray="4 4" />

        {/* Audited Cost Rows */}
        <text x={58} y={-10} fill="#5b5954" fontSize={11.5} fontFamily="monospace">
          TODAY · GPT-6.3 ASTRA
        </text>
        <text x={314} y={-10} textAnchor="end" fill="#1c1c1e" fontSize={13} fontFamily="monospace" fontWeight={700}>
          $2,664/mo
        </text>

        <text x={58} y={18} fill="#5b5954" fontSize={11.5} fontFamily="monospace">
          1. MODEL SWITCH
        </text>
        <text x={314} y={18} textAnchor="end" fill="#ef5a3c" fontSize={12.5} fontFamily="monospace" fontWeight={700}>
          -$1,840
        </text>

        <text x={58} y={44} fill="#5b5954" fontSize={11.5} fontFamily="monospace">
          2. 30% SMART ROUTING
        </text>
        <text x={314} y={44} textAnchor="end" fill="#ef5a3c" fontSize={12.5} fontFamily="monospace" fontWeight={700}>
          -$290
        </text>

        <text x={58} y={70} fill="#5b5954" fontSize={11.5} fontFamily="monospace">
          3. BATCH + PREFIX CACHE
        </text>
        <text x={314} y={70} textAnchor="end" fill="#ef5a3c" fontSize={12.5} fontFamily="monospace" fontWeight={700}>
          -$222
        </text>

        <line x1={58} y1={86} x2={314} y2={86} stroke="#1c1c1e" strokeWidth={1.4} />

        <text x={58} y={114} fill="#1c1c1e" fontSize={13} fontWeight={700}>
          OPTIMIZED
        </text>
        <text x={314} y={116} textAnchor="end" fill="#2340b0" fontSize={21} fontWeight={700} className="rs-serif">
          $312/mo
        </text>

        {/* Envelope Front Pocket */}
        <path d="M0 144L186 226L372 144V312H0Z" fill="#ffffff" stroke="rgba(0,0,0,0.12)" strokeWidth={1} />
        <path d="M0 312L152 210M372 312L220 210" fill="none" stroke="rgba(0,0,0,0.08)" strokeWidth={1.2} />
        <text x={186} y={284} textAnchor="middle" fill="#1f2b5c" fontSize={8.5} letterSpacing="0.18em" opacity={0.75} className="rs-serif">
          RIGHTSIZE BY METERLINE | DETERMINISTIC ENGINE
        </text>
      </g>

      {/* Propped Coral/Teal Savings Badge Card in Front */}
      <g transform="translate(384 352) rotate(7)" filter="url(#rs-stage-shadow)">
        <rect width={224} height={116} rx={3} fill="#ef5a3c" />
        <rect x={10} y={10} width={204} height={96} rx={2} fill="none" stroke="rgba(255,255,255,0.45)" strokeDasharray="4 4" />
        <text x={24} y={38} fill="rgba(255,255,255,0.85)" fontSize={10} fontWeight={700} letterSpacing="0.16em">
          ANNUAL SAVINGS
        </text>
        <text x={24} y={78} fill="#ffffff" fontSize={34} className="rs-serif">
          $28,224/yr
        </text>
        <text x={24} y={98} fill="rgba(255,255,255,0.9)" fontSize={10.5} fontFamily="monospace">
          -88% · +20% METERLINE TRUNK
        </text>
      </g>

      {/* Two-Link Mechanical Drafting Arm Coming Down from Ceiling */}
      <g className="rs-line-art">
        <path d="M388 -60C388 -20 404 4 416 26" className="rs-tube-o" strokeWidth={18} />
        <path d="M388 -60C388 -20 404 4 416 26" className="rs-tube-f" strokeWidth={13} />
        <path d="M388 -60C388 -20 404 4 416 26" className="rs-tube-r" strokeWidth={13} strokeDasharray="1.4 5.5" />
        {/* Shoulder Housing (Coral) */}
        <circle cx={416} cy={26} r={20} className="rs-f-acc" />
        <circle cx={416} cy={26} r={7} className="rs-f-card" />
        {/* Upper Arm Strut */}
        <line x1={416} y1={26} x2={474} y2={148} strokeWidth={16} stroke="var(--rs-line)" />
        <line x1={416} y1={26} x2={474} y2={148} strokeWidth={11} stroke="var(--rs-card)" />
        {/* Elbow Joint (Teal) */}
        <circle cx={474} cy={148} r={14} className="rs-f-sec" />
        <circle cx={474} cy={148} r={5} className="rs-f-card" />
        {/* Forearm Strut to Pen Tip (poised just left of $312/mo) */}
        <line x1={474} y1={148} x2={266} y2={208} strokeWidth={12} stroke="var(--rs-line)" />
        <line x1={474} y1={148} x2={266} y2={208} strokeWidth={8} stroke="var(--rs-card)" />
        {/* Pen Holder & Nib */}
        <circle cx={266} cy={208} r={8} className="rs-f-acc" />
        <path d="M266 208L244 221" strokeWidth={5.5} />
        <path d="M244 221L236 226" strokeWidth={2.2} stroke="#ef5a3c" />
      </g>
    </svg>
  );
}

export function StepLineArt({ step }: { step: 0 | 1 | 2 }) {
  if (step === 0) {
    return (
      <svg viewBox="0 0 240 160" className="h-auto w-full max-w-[260px] overflow-visible" aria-hidden="true">
        <g className="rs-line-art">
          <rect x={28} y={24} width={164} height={106} rx={8} className="rs-f-card" />
          <path d="M28 46H192" className="rs-thin" />
          <circle cx={44} cy={35} r={3} className="rs-f-acc" stroke="none" />
          <circle cx={56} cy={35} r={3} className="rs-f-sec" stroke="none" />
          <path d="M46 68H154M46 86H132M46 104H110" />
          <rect x={122} y={96} width={54} height={16} rx={3} className="rs-f-acc" />
        </g>
      </svg>
    );
  }
  if (step === 1) {
    return (
      <svg viewBox="0 0 240 160" className="h-auto w-full max-w-[260px] overflow-visible" aria-hidden="true">
        <g className="rs-line-art">
          <path d="M24 80H78" />
          <circle cx={96} cy={80} r={24} className="rs-f-card" />
          <circle cx={96} cy={80} r={24} className="rs-s-acc" strokeDasharray="5 5" />
          <circle cx={96} cy={80} r={7} className="rs-f-sec" />
          <path d="M120 72C146 60 154 44 176 44" className="rs-flow-dash" />
          <path d="M120 80H176" className="rs-flow-dash" />
          <path d="M120 88C146 100 154 116 176 116" className="rs-flow-dash" />
          <rect x={178} y={32} width={44} height={24} rx={3} className="rs-f-card" />
          <rect x={178} y={68} width={44} height={24} rx={3} className="rs-f-sec" />
          <rect x={178} y={104} width={44} height={24} rx={3} className="rs-f-acc" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 160" className="h-auto w-full max-w-[260px] overflow-visible" aria-hidden="true">
      <g className="rs-line-art">
        <rect x={44} y={24} width={144} height={104} rx={3} className="rs-f-card" />
        <path d="M44 30L116 84L188 30" />
        <rect x={148} y={36} width={28} height={32} className="rs-f-acc" />
        <path d="M62 96H104M62 108H120" stroke="var(--rs-ink-blue)" />
        <path d="M196 64H218M202 78H224M192 92H208" className="rs-s-sec" strokeWidth={2.4} />
      </g>
    </svg>
  );
}

export function MarginScrawl({ pct }: { pct: number }) {
  if (pct < 5) return null;
  return (
    <div
      className="pointer-events-none absolute right-5 top-14 hidden sm:flex flex-col items-end -rotate-6 text-[var(--rs-accent)]"
      aria-hidden="true"
    >
      <span className="rs-serif text-lg italic leading-none">you save {Math.round(pct)}%!</span>
      <svg viewBox="0 0 64 28" className="mt-1 h-6 w-14 overflow-visible">
        <path
          d="M54 4C34 6 16 12 8 24M8 24L4 14M8 24L18 20"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function FannedReportCards() {
  return (
    <svg viewBox="0 0 420 140" className="mx-auto mb-5 h-auto w-full max-w-[360px] overflow-visible" aria-hidden="true">
      {[
        { x: 18, y: 26, r: -8, fill: "#fdfcf8", tag: "SUPPORT BOT", accent: "#ef5a3c" },
        { x: 132, y: 14, r: 2, fill: "#ffffff", tag: "ANNUAL AUDIT", accent: "#3ec0bb" },
        { x: 244, y: 28, r: 9, fill: "#f2ece1", tag: "METERLINE -20%", accent: "#ef5a3c" },
      ].map((c) => (
        <g key={c.tag} transform={`translate(${c.x} ${c.y}) rotate(${c.r})`}>
          <rect width={144} height={96} rx={3} fill={c.fill} stroke="rgba(0,0,0,0.22)" />
          <rect x={12} y={12} width={44} height={10} rx={1} fill={c.accent} />
          <text x={12} y={40} fill="#1c1c1e" fontSize={9} fontWeight={700} letterSpacing="0.1em">
            {c.tag}
          </text>
          <path d="M12 56H126M12 68H102M12 80H84" stroke="rgba(28,28,30,0.25)" strokeWidth={1.6} strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}
