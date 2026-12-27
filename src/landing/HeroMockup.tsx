interface HeroMockupProps {
  readonly title: string;
  readonly modeLabel: string;
  readonly gridBadge: string;
  readonly motorLabel: string;
  readonly statusText: string;
}

export function HeroMockup({
  title,
  modeLabel,
  gridBadge,
  motorLabel,
  statusText,
}: HeroMockupProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-300/90 bg-white shadow-xl shadow-zinc-900/8">
      {/* Window Title Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-200">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400/90" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
          <span className="ml-2 truncate font-mono text-[11px] text-zinc-300">
            {title}
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/30">
          <span className="neocade-sim-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {modeLabel}
        </span>
      </div>

      {/* Schematic Canvas Preview */}
      <div className="cad-sheet-grid relative bg-[#F8FAF8] p-3 sm:p-5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>A4 · 1:1</span>
          <span className="rounded bg-white/90 px-2 py-0.5 text-zinc-600 ring-1 ring-zinc-200">
            {gridBadge}
          </span>
        </div>

        <svg
          viewBox="0 0 640 360"
          className="h-auto w-full rounded-lg border border-emerald-900/20 bg-white/90"
          role="img"
          aria-label={title}
        >
          {/* Sheet border */}
          <rect
            x="10"
            y="10"
            width="620"
            height="340"
            fill="none"
            stroke="#166534"
            strokeWidth="1.5"
            strokeOpacity="0.45"
          />

          {/* Column dividers */}
          <line
            x1="315"
            y1="26"
            x2="315"
            y2="334"
            stroke="#D4D4D8"
            strokeWidth="1"
            strokeDasharray="4 4"
          />

          {/* === POWER CIRCUIT (LEFT) === */}
          {/* Phase labels */}
          <g fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" textAnchor="middle">
            <text x="90" y="38" fill="#B45309">L1</text>
            <text x="140" y="38" fill="#18181B">L2</text>
            <text x="190" y="38" fill="#71717A">L3</text>
            <text x="240" y="38" fill="#16A34A">PE</text>
          </g>

          {/* 3-phase energized vertical feeders */}
          <g strokeWidth="2.5" strokeLinecap="round">
            <line x1="90" y1="46" x2="90" y2="262" stroke="#B45309" />
            <line x1="140" y1="46" x2="140" y2="262" stroke="#18181B" />
            <line x1="190" y1="46" x2="190" y2="262" stroke="#71717A" />
            <line x1="240" y1="46" x2="240" y2="292" stroke="#16A34A" strokeDasharray="6 3" />
          </g>

          {/* Circuit breaker -Q1 */}
          <g>
            <rect x="74" y="76" width="132" height="42" rx="4" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.2" />
            <line x1="90" y1="76" x2="90" y2="118" stroke="#DC2626" strokeWidth="2.5" />
            <line x1="140" y1="76" x2="140" y2="118" stroke="#DC2626" strokeWidth="2.5" />
            <line x1="190" y1="76" x2="190" y2="118" stroke="#DC2626" strokeWidth="2.5" />
            <line x1="86" y1="84" x2="94" y2="92" stroke="#18181B" strokeWidth="1.6" />
            <line x1="94" y1="84" x2="86" y2="92" stroke="#18181B" strokeWidth="1.6" />
            <line x1="136" y1="84" x2="144" y2="92" stroke="#18181B" strokeWidth="1.6" />
            <line x1="144" y1="84" x2="136" y2="92" stroke="#18181B" strokeWidth="1.6" />
            <line x1="186" y1="84" x2="194" y2="92" stroke="#18181B" strokeWidth="1.6" />
            <line x1="194" y1="84" x2="186" y2="92" stroke="#18181B" strokeWidth="1.6" />
            <line x1="90" y1="98" x2="190" y2="98" stroke="#71717A" strokeWidth="1" strokeDasharray="3 2" />
            <text x="58" y="102" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#18181B" textAnchor="end">-Q1</text>
          </g>

          {/* Contactor -KM1 */}
          <g>
            <rect x="74" y="144" width="132" height="42" rx="4" fill="#FEF2F2" stroke="#FCA5A5" strokeWidth="1.2" />
            <line x1="90" y1="144" x2="90" y2="186" stroke="#DC2626" strokeWidth="2.6" />
            <line x1="140" y1="144" x2="140" y2="186" stroke="#DC2626" strokeWidth="2.6" />
            <line x1="190" y1="144" x2="190" y2="186" stroke="#DC2626" strokeWidth="2.6" />
            <line x1="90" y1="165" x2="190" y2="165" stroke="#DC2626" strokeWidth="1" strokeDasharray="3 2" />
            <text x="58" y="169" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#DC2626" textAnchor="end">-KM1</text>
          </g>

          {/* Thermal relay -F1 */}
          <g>
            <rect x="74" y="208" width="132" height="32" rx="4" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.2" />
            <polyline points="90,208 90,217 97,221 83,227 90,231 90,240" fill="none" stroke="#B45309" strokeWidth="2" />
            <polyline points="140,208 140,217 147,221 133,227 140,231 140,240" fill="none" stroke="#18181B" strokeWidth="2" />
            <polyline points="190,208 190,217 197,221 183,227 190,231 190,240" fill="none" stroke="#71717A" strokeWidth="2" />
            <text x="58" y="228" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#18181B" textAnchor="end">-F1</text>
          </g>

          {/* Motor M1 */}
          <g>
            <line x1="90" y1="262" x2="115" y2="275" stroke="#B45309" strokeWidth="2.5" />
            <line x1="190" y1="262" x2="165" y2="275" stroke="#71717A" strokeWidth="2.5" />
            <line x1="240" y1="292" x2="176" y2="292" stroke="#16A34A" strokeWidth="2" strokeDasharray="5 3" />
            <circle cx="140" cy="292" r="34" fill="#ECFDF5" stroke="#059669" strokeWidth="2.8" />
            <text x="140" y="291" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="20" fontWeight="800" fill="#065F46">M</text>
            <text x="140" y="308" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#059669">3~</text>
            <rect x="200" y="314" width="96" height="20" rx="10" fill="#DCFCE7" stroke="#86EFAC" strokeWidth="1" />
            <text x="248" y="328" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="10" fontWeight="700" fill="#166534">
              {motorLabel}
            </text>
          </g>

          {/* === CONTROL CIRCUIT (RIGHT) === */}
          {/* Top rail L1 & bottom rail N */}
          <text x="350" y="54" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#DC2626">L1</text>
          <line x1="370" y1="50" x2="585" y2="50" stroke="#DC2626" strokeWidth="2.4" />
          <text x="350" y="314" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#2563EB">N</text>
          <line x1="370" y1="310" x2="585" y2="310" stroke="#2563EB" strokeWidth="2.4" />

          {/* Control branch 1: -F1 NC -> -S0 NC -> -S1 NO || -KM1 NO -> -KM1 coil */}
          <line x1="420" y1="50" x2="420" y2="236" stroke="#DC2626" strokeWidth="2.2" />
          <line x1="420" y1="274" x2="420" y2="310" stroke="#2563EB" strokeWidth="2.2" />
          <circle cx="420" cy="50" r="3.5" fill="#DC2626" />
          <circle cx="420" cy="310" r="3.5" fill="#2563EB" />

          {/* -S0 Stop NC */}
          <rect x="404" y="78" width="32" height="32" rx="4" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.2" />
          <line x1="420" y1="78" x2="420" y2="110" stroke="#DC2626" strokeWidth="2.4" />
          <text x="396" y="98" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#18181B" textAnchor="end">-S0</text>

          {/* Latching parallel branch */}
          <line x1="420" y1="132" x2="495" y2="132" stroke="#DC2626" strokeWidth="2.2" />
          <line x1="495" y1="132" x2="495" y2="202" stroke="#DC2626" strokeWidth="2.2" />
          <line x1="420" y1="202" x2="495" y2="202" stroke="#DC2626" strokeWidth="2.2" />
          <circle cx="420" cy="132" r="3.5" fill="#DC2626" />
          <circle cx="420" cy="202" r="3.5" fill="#DC2626" />

          {/* -S1 Start NO (released) */}
          <rect x="404" y="150" width="32" height="34" rx="4" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.2" />
          <line x1="420" y1="150" x2="420" y2="158" stroke="#DC2626" strokeWidth="2.2" />
          <line x1="420" y1="176" x2="420" y2="184" stroke="#DC2626" strokeWidth="2.2" />
          <line x1="420" y1="176" x2="411" y2="158" stroke="#18181B" strokeWidth="2" />
          <text x="396" y="171" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#18181B" textAnchor="end">-S1</text>

          {/* -KM1 latching contact (closed, energized) */}
          <rect x="479" y="150" width="32" height="34" rx="4" fill="#FEF2F2" stroke="#FCA5A5" strokeWidth="1.2" />
          <line x1="495" y1="150" x2="495" y2="184" stroke="#DC2626" strokeWidth="2.5" />
          <text x="519" y="171" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#DC2626">-KM1</text>

          {/* -KM1 Coil */}
          <rect x="398" y="236" width="44" height="38" rx="4" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.2" />
          <text x="420" y="259" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="800" fill="#92400E">KM1</text>
          <text x="390" y="246" fontFamily="ui-monospace, monospace" fontSize="9" fill="#71717A" textAnchor="end">A1</text>
          <text x="390" y="270" fontFamily="ui-monospace, monospace" fontSize="9" fill="#71717A" textAnchor="end">A2</text>

          {/* Pilot lamp -H1 branch */}
          <line x1="495" y1="202" x2="565" y2="202" stroke="#DC2626" strokeWidth="2.2" />
          <line x1="565" y1="202" x2="565" y2="236" stroke="#DC2626" strokeWidth="2.2" />
          <line x1="565" y1="274" x2="565" y2="310" stroke="#2563EB" strokeWidth="2.2" />
          <circle cx="495" cy="202" r="3.5" fill="#DC2626" />
          <circle cx="565" cy="310" r="3.5" fill="#2563EB" />
          <circle cx="565" cy="255" r="19" fill="#22C55E" fillOpacity="0.22" stroke="#16A34A" strokeWidth="2.4" />
          <line x1="552" y1="242" x2="578" y2="268" stroke="#15803D" strokeWidth="2" />
          <line x1="578" y1="242" x2="552" y2="268" stroke="#15803D" strokeWidth="2" />
          <text x="592" y="259" fontFamily="ui-monospace, monospace" fontSize="11" fontWeight="700" fill="#15803D">-H1</text>
        </svg>
      </div>

      {/* Bottom Status Bar */}
      <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-100 px-3.5 py-2 font-mono text-[11px] text-zinc-600">
        <span>{statusText}</span>
        <span>X: 140 · Y: 290</span>
      </div>
    </div>
  );
}
