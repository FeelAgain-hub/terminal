'use client';

import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowUpRight,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FolderOpen,
  ShieldCheck,
  Eye,
  Landmark,
} from 'lucide-react';

interface ExecutiveBriefingProps {
  fallbackLevel: number | null;
  liveSessions: number | null;
  onOpenWorkspace: () => void;
  onOpenCalculator: () => void;
  onOpenMatrix: () => void;
  onExportPdf: () => Promise<void> | void;
  isExportingPdf?: boolean;
}

const ROI_SERIES = [
  { yr: 'Y1', cost: 1, protected: 3 },
  { yr: 'Y2', cost: 1, protected: 5 },
  { yr: 'Y3', cost: 1, protected: 7 },
  { yr: 'Y4', cost: 1, protected: 9 },
  { yr: 'Y5', cost: 1, protected: 10 },
];

const OVERHEAD_SERIES = [
  { model: 'Legacy NGO', care: 70, overhead: 30 },
  { model: 'FEEL Bus Max', care: 93, overhead: 7 },
  { model: 'FEEL Target', care: 97, overhead: 3 },
];

const ESCROW_SERIES = [
  { yr: '2024', shadow: 64, bank: 4 },
  { yr: '2025', shadow: 52, bank: 18 },
  { yr: '2026', shadow: 34, bank: 38 },
  { yr: '2027', shadow: 18, bank: 54 },
  { yr: '2028', shadow: 8, bank: 64 },
];

const COVERAGE_SERIES = [
  { stage: 'As-Is (1%)', users: 100 },
  { stage: '10% Reserve', users: 340 },
  { stage: 'To-Be (15%)', users: 502 },
];

const MWI_SERIES = [
  { yr: '2024', baseline: 42, feel: 42 },
  { yr: '2025', baseline: 34, feel: 52 },
  { yr: '2026', baseline: 26, feel: 65 },
  { yr: '2027', baseline: 18, feel: 77 },
  { yr: '2028', baseline: 12, feel: 85 },
];

const AUDIT_SERIES = [
  { yr: '2024', unverified: 250, audited: 0 },
  { yr: '2025', unverified: 175, audited: 75 },
  { yr: '2026', unverified: 80, audited: 170 },
  { yr: '2027', unverified: 0, audited: 250 },
];

export default function ExecutiveBriefing({
  fallbackLevel,
  liveSessions,
  onOpenWorkspace,
  onOpenCalculator,
  onOpenMatrix,
  onExportPdf,
  isExportingPdf = false,
}: ExecutiveBriefingProps) {
  const [mounted, setMounted] = useState(false);
  const [pinnedCards, setPinnedCards] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  const togglePin = (id: string) => {
    setPinnedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const cards = [
    {
      id: 'roi',
      kicker: '01 / WHO ECONOMIC MULTIPLIER',
      headline: '1:10',
      headlineAccent: 'text-[#D4A017]',
      subMetric: 'Range: 1:3 to 1:10 · LSE $8B–$28B/yr GDP shield',
      conclusion:
        'Each $1 allocated to evidence-based trauma care prevents $3 to $10 in productivity loss and uncompensated healthcare load.',
      basis: 'FACT · WHO / LSE Methodology',
      chartTitle: 'Economic Loss Prevented per $1 Deployed',
      chart: (
        <ResponsiveContainer width="100%" height={116}>
          <AreaChart data={ROI_SERIES} margin={{ top: 6, right: 6, left: -26, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="yr" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#050A15',
                border: '1px solid rgba(255,255,255,0.12)',
                fontSize: '11px',
              }}
            />
            <Area
              type="monotone"
              dataKey="protected"
              name="Loss Prevented ($)"
              stroke="#D4A017"
              fill="#D4A017"
              fillOpacity={0.18}
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      ),
    },
    {
      id: 'overhead',
      kicker: '02 / OVERHEAD COMPRESSION',
      headline: '30% → 3%',
      headlineAccent: 'text-emerald-400',
      subMetric: 'Target bus fee: 3%–7% vs legacy 30%+ overhead',
      conclusion:
        'Replacing fragmented grant sub-contracting with automated clearing raises net capital reaching clinicians from 70% to 93%–97%.',
      basis: 'FACT / TARGET · Interoperability Spec',
      chartTitle: 'Capital Reaching Direct Care (%)',
      chart: (
        <ResponsiveContainer width="100%" height={116}>
          <BarChart data={OVERHEAD_SERIES} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="model" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#050A15',
                border: '1px solid rgba(255,255,255,0.12)',
                fontSize: '11px',
              }}
            />
            <Bar dataKey="care" name="Direct Care %" fill="#10b981" radius={[3, 3, 0, 0]} />
            <Bar dataKey="overhead" name="Overhead %" fill="#ef4444" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      ),
    },
    {
      id: 'escrow',
      kicker: '03 / BANK ESCROW DETINIZATION',
      headline: '+€64M',
      headlineAccent: 'text-[#00F5FF]',
      subMetric: 'Annual range: €48M–€64M · 10,000+ FOP accounts',
      conclusion:
        'Verified escrow payouts convert 50% of 5,000–8,000 off-ledger practitioners into compliant sole-proprietor accounts and low-cost bank liabilities.',
      basis: 'FACT (€48–64M Gap) · ASSUMPTION (50% FOP)',
      chartTitle: 'Shadow Cash vs Regulated Bank Escrow (€M)',
      chart: (
        <ResponsiveContainer width="100%" height={116}>
          <AreaChart data={ESCROW_SERIES} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="yr" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#050A15',
                border: '1px solid rgba(255,255,255,0.12)',
                fontSize: '11px',
              }}
            />
            <Area
              type="monotone"
              dataKey="bank"
              name="Bank Escrow (€M)"
              stroke="#00F5FF"
              fill="#00F5FF"
              fillOpacity={0.18}
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="shadow"
              name="Shadow Flow (€M)"
              stroke="#f87171"
              fill="#f87171"
              fillOpacity={0.08}
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
          </AreaChart>
        </ResponsiveContainer>
      ),
    },
    {
      id: 'coverage',
      kicker: '04 / NATIONAL CAPACITY EXPANSION',
      headline: '500k+',
      headlineAccent: 'text-white',
      subMetric: 'Up from ~100k (1% of 9.6M need) · $0.00 state CapEx',
      conclusion:
        'Routing just 15% of the 38,000+ UNICEF/WHO-trained specialist reserve scales throughput 5x on $5M already invested by the consortium.',
      basis: 'FACT ($5M CapEx) · ASSUMPTION (15% Reserve)',
      chartTitle: 'Annual Patient Throughput (Thousands)',
      chart: (
        <ResponsiveContainer width="100%" height={116}>
          <BarChart data={COVERAGE_SERIES} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="stage" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#050A15',
                border: '1px solid rgba(255,255,255,0.12)',
                fontSize: '11px',
              }}
            />
            <Bar dataKey="users" name="Patients (k/yr)" fill="#38bdf8" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      ),
    },
    {
      id: 'mwi',
      kicker: '05 / COMPOSITE MWI & MHEI SCORE',
      headline: '85/100',
      headlineAccent: 'text-[#00F5FF]',
      subMetric: 'Crisis baseline: 12/100 · NBU anonymized custody',
      conclusion:
        'Linking bank transaction velocity with PHQ-9/GAD-7 clinical deltas turns mental health capacity into an actionable leading GDP indicator.',
      basis: 'MODEL · NBU MHEI Index Divergence',
      chartTitle: '2024–2028 Index Trajectory',
      chart: (
        <ResponsiveContainer width="100%" height={116}>
          <LineChart data={MWI_SERIES} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="yr" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#050A15',
                border: '1px solid rgba(255,255,255,0.12)',
                fontSize: '11px',
              }}
            />
            <Line
              type="monotone"
              dataKey="feel"
              name="FEEL Again Bus"
              stroke="#00F5FF"
              strokeWidth={2.5}
              dot={{ r: 2.5 }}
            />
            <Line
              type="monotone"
              dataKey="baseline"
              name="Inaction Baseline"
              stroke="#ef4444"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      ),
    },
    {
      id: 'ifi',
      kicker: '06 / IFI OUTCOME GUARANTEES',
      headline: '€250M',
      headlineAccent: 'text-[#D4A017]',
      subMetric: '100% blockchain audit · Train-for-Care €360 vs €800',
      conclusion:
        'World Bank and EBRD recovery guarantees shift from input-funded disbursements to immutable outcome-verified Social Impact Bonds.',
      basis: 'FACT (€250M Envelope) · Solana / Quoroom Audit',
      chartTitle: 'Outcome-Verified Portfolio Transition (€M)',
      chart: (
        <ResponsiveContainer width="100%" height={116}>
          <BarChart data={AUDIT_SERIES} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="yr" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#050A15',
                border: '1px solid rgba(255,255,255,0.12)',
                fontSize: '11px',
              }}
            />
            <Bar dataKey="audited" stackId="a" name="Outcome Audited (€M)" fill="#D4A017" />
            <Bar dataKey="unverified" stackId="a" name="Unverified Input (€M)" fill="#334155" />
          </BarChart>
        </ResponsiveContainer>
      ),
    },
  ];

  const factCheckRows = [
    {
      domain: 'National Funding & Deficit',
      verifiedFact:
        '$417M annual MHPSS funding currently lacks unified outcome tracking. At 4,000 active clinicians × 25 patients/week = ~100,000 persons/year (1% of 9.6M estimated need).',
      conservativeAssumption:
        'Routing 15% of the existing 38,000+ UNICEF/WHO-trained reserve (5,700 specialists × ~88 cases/yr) expands throughput to 500,000+ persons/year without new state infrastructure outlay.',
      origin: 'WHO / NBU Briefing · dashboard.feelagain.me',
    },
    {
      domain: 'Infrastructure & Overhead',
      verifiedFact:
        'The FEEL Again consortium has already funded $5M in interoperability infrastructure ($0.00 state CapEx). Legacy humanitarian intermediation consumes 30%+ in administrative overhead.',
      conservativeAssumption:
        'Digital clearing compresses operational fee bands to 3%–7%, redirecting 23–27 percentage points of donor and state capital directly to verified clinician payouts.',
      origin: 'Consortium CapEx Ledger · dashboard.feelagain.me',
    },
    {
      domain: 'Commercial Banking & Shadow Flow',
      verifiedFact:
        'Between 5,000 and 8,000 private practitioners currently settle €48M–€64M annually via cash or P2P transfers outside commercial bank escrow and tax reporting.',
      conservativeAssumption:
        'Mandatory platform payout verification converts a conservative 50% of shadow practitioners alongside ecosystem entrants into 10,000+ formal FOP bank accounts.',
      origin: 'Veterans Financial Inclusion Charter · NBU Review',
    },
    {
      domain: 'Train-for-Care & Clinical Unit Cost',
      verifiedFact:
        'One training cohort of 20 psychologists costs €90,000 and delivers 20 × 150 = 3,000 pro-bono clinical hours. WHO standard therapy averages 16 sessions × €50 = €800/patient.',
      conservativeAssumption:
        'Applying 12-session EMDR and VR protocols serves 3,000 / 12 = 250 beneficiaries per cohort, lowering effective unit cost to €90,000 / 250 = €360 per beneficiary.',
      origin: 'FEEL Again Blended Finance Simulator · dashboard.feelagain.me',
    },
  ];

  return (
    <div className="space-y-12 pb-12">
      {/* Executive Masthead */}
      <section className="border-b border-white/10 pb-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-4">
            <div className="text-xs font-mono uppercase tracking-[0.2em] text-[#D4A017]">
              EXECUTIVE BANKING BRIEFING · NBU / EBRD / COMMERCIAL ESCROW · DASHBOARD.FEELAGAIN.ME
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
              MHPSS Financial Interoperability &amp; Bank Escrow Briefing
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-300">
              Decision-grade briefing on transitioning Ukraine&apos;s $417M annual mental health expenditure from fragmented, unverified grant flows into regulated commercial bank escrow, verifiable FOP accounts, and macroeconomically indexed outcome guarantees.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 lg:items-end shrink-0">
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              TELEMETRY SOURCE: DASHBOARD.FEELAGAIN.ME ·{' '}
              <span className="text-white">
                {fallbackLevel ? `TIER ${fallbackLevel}` : 'SYNCED'}
              </span>
              {liveSessions ? ` · ${liveSessions.toLocaleString()} DAILY SESSIONS` : ''}
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href="https://dashboard.feelagain.me"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                dashboard.feelagain.me
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={onExportPdf}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer transition-colors disabled:opacity-50"
              >
                <FileDown className="h-3.5 w-3.5 text-[#D4A017]" />
                {isExportingPdf ? 'Generating PDF...' : 'Export Briefing PDF'}
              </button>
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D4A017] px-4 py-2.5 text-xs font-semibold text-[#050A15] hover:bg-[#e5b324] cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Workspace Drive / Sheets / Picker
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Modular Grid System with Hover-to-Reveal Financial Chart Thumbnails */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-slate-400">
              ARM&apos;S-LENGTH EXECUTIVE KPI GRID
            </div>
            <h2 className="mt-1 font-serif text-2xl font-medium text-white">
              Core Banking &amp; Macroeconomic Conclusions
            </h2>
          </div>
          <div className="text-xs text-slate-400">
            Hover, focus, or click any card preview to illuminate financial chart telemetry.
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => {
            const isPinned = !!pinnedCards[card.id];
            return (
              <article
                key={card.id}
                tabIndex={0}
                onClick={() => togglePin(card.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    togglePin(card.id);
                  }
                }}
                aria-label={`${card.kicker} ${card.headline}`}
                className="group relative flex flex-col justify-between rounded-xl border border-white/10 bg-[#050A15] p-6 transition-colors duration-200 hover:border-white/25 focus:border-[#D4A017]/60 focus:outline-none cursor-pointer"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-widest text-slate-400">
                    <span>{card.kicker}</span>
                    <Eye
                      className={`h-3.5 w-3.5 transition-colors ${
                        isPinned ? 'text-[#00F5FF]' : 'text-slate-600 group-hover:text-white'
                      }`}
                    />
                  </div>

                  <div className="pt-1">
                    <div
                      className={`text-5xl font-extrabold tracking-tight tabular-nums xl:text-6xl ${card.headlineAccent}`}
                    >
                      {card.headline}
                    </div>
                    <div className="mt-2 font-mono text-xs text-slate-300 tabular-nums">
                      {card.subMetric}
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-300">{card.conclusion}</p>
                </div>

                {/* Hover-to-Reveal Financial Chart Thumbnail Slot */}
                <div className="mt-6 border-t border-white/10 pt-4">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-400">{card.chartTitle}</span>
                    <span className="text-slate-500 group-hover:text-[#D4A017] transition-colors">
                      {isPinned ? 'Pinned Preview' : 'Hover to Reveal'}
                    </span>
                  </div>

                  <div
                    className={`rounded-lg border border-white/5 bg-[#081224] p-2 transition-all duration-300 ${
                      isPinned
                        ? 'opacity-100 blur-0 ring-1 ring-[#00F5FF]/30'
                        : 'opacity-20 blur-[1.5px] group-hover:opacity-100 group-hover:blur-0 group-focus-within:opacity-100 group-focus-within:blur-0'
                    }`}
                  >
                    {mounted ? (
                      card.chart
                    ) : (
                      <div className="h-[116px] w-full rounded bg-white/5" />
                    )}
                  </div>

                  <div className="mt-3 text-[11px] font-mono text-slate-500">{card.basis}</div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section: Critical Fact-Checking & Data Origin */}
      <section
        id="critical-fact-checking"
        className="rounded-xl border border-white/10 bg-[#050A15] p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-[#D4A017]">
              SECTION 01 · EVIDENCE AUDIT &amp; PROVENANCE
            </div>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-white sm:text-3xl">
              Critical Fact-Checking &amp; Data Origin
            </h2>
          </div>
          <a
            href="https://dashboard.feelagain.me"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs font-mono text-[#00F5FF] hover:underline"
          >
            Primary Verification Ledger: dashboard.feelagain.me
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>

        <p className="max-w-4xl text-sm leading-relaxed text-slate-300">
          All quantitative statements in this briefing separate verified baseline observations from conservative operational assumptions. Live transactional telemetry, clinician verification logs (Diia / NSZU cross-checks), and clearing ratios originate from{' '}
          <a
            href="https://dashboard.feelagain.me"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-white underline decoration-[#00F5FF]/50 underline-offset-4 hover:text-[#00F5FF]"
          >
            dashboard.feelagain.me
          </a>
          . No unverified projections or synthetic growth multipliers are included; every model output follows explicit [Quantity × Value × Period] arithmetic.
        </p>

        <div className="overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] font-mono uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium w-44">Domain</th>
                <th className="px-4 py-3 font-medium">Verified Baseline Fact</th>
                <th className="px-4 py-3 font-medium">Explicit Conservative Assumption</th>
                <th className="px-4 py-3 font-medium w-52">Data Origin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {factCheckRows.map((row) => (
                <tr key={row.domain} className="align-top hover:bg-white/[0.02]">
                  <td className="px-4 py-4 font-semibold text-white">{row.domain}</td>
                  <td className="px-4 py-4 text-slate-300 leading-relaxed">{row.verifiedFact}</td>
                  <td className="px-4 py-4 text-slate-300 leading-relaxed">
                    {row.conservativeAssumption}
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-slate-400">{row.origin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-slate-400">
          <span>
            Interactive inspection of As-Is vs To-Be institutional rows and Blended Finance formulas is available directly inside this terminal.
          </span>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenMatrix}
              className="rounded-lg border border-white/15 px-3 py-1.5 font-medium text-white hover:bg-white/5 cursor-pointer"
            >
              View NBU As-Is / To-Be Matrix
            </button>
            <button
              type="button"
              onClick={onOpenCalculator}
              className="rounded-lg border border-white/15 px-3 py-1.5 font-medium text-white hover:bg-white/5 cursor-pointer"
            >
              Open Blended Finance Calculator
            </button>
          </div>
        </div>
      </section>

      {/* Section: Strategic Recommendation */}
      <section
        id="strategic-recommendation"
        className="rounded-xl border border-[#D4A017]/30 bg-[#050A15] p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-[#D4A017]">
              SECTION 02 · BOARD &amp; REGULATOR ACTION MANDATE
            </div>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-white sm:text-3xl">
              Strategic Recommendation
            </h2>
          </div>
          <a
            href="https://feelagain.me"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#050A15] hover:bg-slate-200 transition-colors"
          >
            feelagain.me
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-lg border border-white/10 bg-white/[0.02] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#00F5FF]">
              <Landmark className="h-4 w-4" />
              1. Commercial Banks
            </div>
            <h3 className="text-base font-semibold text-white">
              Deploy Dedicated MHPSS Escrow &amp; FOP Settlement Rails
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              Establish automated escrow clearing accounts for donor and institutional disbursements to onboard 10,000+ formal FOP practitioner accounts, capturing €48M–€64M in annual shadow cash flow while delivering verifiable KPIs under the Veterans Financial Inclusion Charter.
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.02] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D4A017]">
              <ShieldCheck className="h-4 w-4" />
              2. National Bank of Ukraine (NBU)
            </div>
            <h3 className="text-base font-semibold text-white">
              Institutionalize Anonymized MHEI Custody
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              Adopt the Mental Health Economic Index (MHEI) strictly as an anonymized macroeconomic data custodian, pairing regulated bank settlement velocity with aggregated clinical recovery scores to quantify workforce productivity and credit risk trajectories in GDP models.
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/[0.02] p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400">
              <FolderOpen className="h-4 w-4" />
              3. World Bank &amp; EBRD Guarantees
            </div>
            <h3 className="text-base font-semibold text-white">
              Attach Outcome Audits to €250M Recovery Portfolios
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              Require immutable session verification across recovery credit guarantees and deploy Blended Finance Train-for-Care tranches (€90,000 per 20-clinician cohort delivering 3,000 pro-bono hours at €360 effective cost per beneficiary versus €800 WHO market standard).
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
          <p className="text-sm text-slate-300">
            Proceed with formal consortium onboarding and technical charter documentation at{' '}
            <a
              href="https://feelagain.me"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white underline decoration-[#D4A017] underline-offset-4 hover:text-[#D4A017]"
            >
              feelagain.me
            </a>{' '}
            or inspect live operational metrics at{' '}
            <a
              href="https://dashboard.feelagain.me"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white underline decoration-[#00F5FF] underline-offset-4 hover:text-[#00F5FF]"
            >
              dashboard.feelagain.me
            </a>
            .
          </p>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={onExportPdf}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              <FileDown className="h-3.5 w-3.5 text-[#D4A017]" />
              {isExportingPdf ? 'Generating PDF...' : 'Download PDF Briefing'}
            </button>
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D4A017]/40 bg-[#D4A017]/10 px-4 py-2 text-xs font-semibold text-[#D4A017] hover:bg-[#D4A017]/20 cursor-pointer"
            >
              Export Briefing &amp; Model to Google Workspace
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
