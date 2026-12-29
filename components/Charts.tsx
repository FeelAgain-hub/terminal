'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

interface OutcomesChartsProps {
  symptomData: { name: string; score: number }[];
  outcomeTrend: { month: string; success: number }[];
}

interface EnrichedOutcomePoint {
  label: string;
  value: number;
  movingAvg: number;
  deviationPct: number;
  isAnomaly: boolean;
}

const ANOMALY_THRESHOLD_PCT = 15;

function computeMovingAverageSeries<T>(
  items: T[],
  getLabel: (item: T) => string,
  getValue: (item: T) => number,
  windowSize = 3
): EnrichedOutcomePoint[] {
  return items.map((item, idx) => {
    const start = Math.max(0, idx - windowSize + 1);
    const slice = items.slice(start, idx + 1);
    const avg = slice.reduce((sum, entry) => sum + getValue(entry), 0) / slice.length;
    const val = getValue(item);
    const deviationPct = avg !== 0 ? ((val - avg) / avg) * 100 : 0;
    const isAnomaly = Math.abs(deviationPct) > ANOMALY_THRESHOLD_PCT;
    return {
      label: getLabel(item),
      value: val,
      movingAvg: Number(avg.toFixed(1)),
      deviationPct: Number(deviationPct.toFixed(1)),
      isAnomaly,
    };
  });
}

interface CustomDotProps {
  cx?: number;
  cy?: number;
  payload?: EnrichedOutcomePoint;
  normalColor: string;
  alertColor: string;
}

const AnomalyAwareDot: React.FC<CustomDotProps> = ({
  cx,
  cy,
  payload,
  normalColor,
  alertColor,
}) => {
  if (typeof cx !== 'number' || typeof cy !== 'number' || !payload) {
    return null;
  }
  if (payload.isAnomaly) {
    return (
      <g>
        <circle cx={cx} cy={cy} r={7} fill={alertColor} fillOpacity={0.22} />
        <circle
          cx={cx}
          cy={cy}
          r={4}
          fill={alertColor}
          stroke="#050A15"
          strokeWidth={1.5}
        />
      </g>
    );
  }
  return (
    <circle
      cx={cx}
      cy={cy}
      r={3}
      fill={normalColor}
      stroke="#050A15"
      strokeWidth={1}
    />
  );
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: EnrichedOutcomePoint }>;
  unit?: string;
  metricName: string;
}

const AnomalyTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  unit = '',
  metricName,
}) => {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const point = payload[0].payload;
  const sign = point.deviationPct > 0 ? '+' : '';

  return (
    <div className="rounded-lg border border-white/15 bg-[#050A15] p-3 text-[11px] font-mono shadow-xl">
      <div className="mb-1.5 font-semibold text-white">{point.label}</div>
      <div className="flex items-center justify-between gap-4 text-slate-300">
        <span>{metricName}:</span>
        <span className="font-bold text-white tabular-nums">
          {point.value}
          {unit}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-slate-400">
        <span>3-Period MA:</span>
        <span className="tabular-nums">
          {point.movingAvg}
          {unit}
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-white/10 pt-1.5">
        <span className="text-slate-400">MA Deviation:</span>
        <span
          className={`font-bold tabular-nums ${
            point.isAnomaly ? 'text-red-400' : 'text-emerald-400'
          }`}
        >
          {sign}
          {point.deviationPct}%
        </span>
      </div>
      {point.isAnomaly && (
        <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
          Anomaly: &gt;15% from MA
        </div>
      )}
    </div>
  );
};

export const OutcomesCharts: React.FC<OutcomesChartsProps> = ({ symptomData, outcomeTrend }) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const enrichedSymptoms = useMemo(
    () => computeMovingAverageSeries(symptomData, (d) => d.name, (d) => d.score),
    [symptomData]
  );

  const enrichedSuccess = useMemo(
    () => computeMovingAverageSeries(outcomeTrend, (d) => d.month, (d) => d.success),
    [outcomeTrend]
  );

  const symptomAnomalies = useMemo(
    () => enrichedSymptoms.filter((p) => p.isAnomaly),
    [enrichedSymptoms]
  );
  const successAnomalies = useMemo(
    () => enrichedSuccess.filter((p) => p.isAnomaly),
    [enrichedSuccess]
  );

  const symptomHasAlert = symptomAnomalies.length > 0;
  const successHasAlert = successAnomalies.length > 0;

  if (!mounted) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-[396px] w-full bg-[#050A15] border border-white/10 rounded-xl" />
        <div className="h-[396px] w-full bg-[#050A15] border border-white/10 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Chart 1: Symptom Reduction */}
      <div
        className={`bg-[#050A15] border p-6 rounded-xl transition-colors ${
          symptomHasAlert ? 'border-amber-500/40' : 'border-white/10'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
              Symptom Reduction (PHQ-9/GAD-7)
            </h3>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Threshold: ±15% vs 3-Period Moving Average
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider ${
              symptomHasAlert ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {symptomHasAlert ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                <span>{symptomAnomalies.length} Anomaly Point(s) (&gt;15% MA)</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Nominal (&le;15% MA)</span>
              </>
            )}
          </div>
        </div>

        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={enrichedSymptoms}>
              <defs>
                <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={symptomHasAlert ? '#F59E0B' : '#00F5FF'}
                    stopOpacity={0.28}
                  />
                  <stop
                    offset="95%"
                    stopColor={symptomHasAlert ? '#F59E0B' : '#00F5FF'}
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748B"
                fontSize={10}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#64748B"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `${value}`}
              />
              <Tooltip content={<AnomalyTooltip metricName="Symptom Score" />} />
              <Area
                type="monotone"
                dataKey="value"
                name="Score"
                stroke={symptomHasAlert ? '#F59E0B' : '#00F5FF'}
                fillOpacity={1}
                fill="url(#colorScore)"
                strokeWidth={2}
                dot={(dotProps) => (
                  <AnomalyAwareDot
                    key={`sym-dot-${dotProps.index}`}
                    cx={dotProps.cx}
                    cy={dotProps.cy}
                    payload={dotProps.payload}
                    normalColor="#00F5FF"
                    alertColor="#EF4444"
                  />
                )}
                activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 1.5 }}
              />
              <Line
                type="monotone"
                dataKey="movingAvg"
                name="3-Period MA"
                stroke="#94A3B8"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] font-mono text-slate-400">
          <span>
            Series: {symptomHasAlert ? 'Amber Shift (Protocol Variance)' : 'Cyan Nominal'} · Dashed: 3-Period MA
          </span>
          {symptomHasAlert && (
            <span className="text-red-400">
              Flagged: {symptomAnomalies.map((a) => `${a.label} (${a.deviationPct}%)`).join(', ')}
            </span>
          )}
        </div>
      </div>

      {/* Chart 2: Success Rate Trend */}
      <div
        className={`bg-[#050A15] border p-6 rounded-xl transition-colors ${
          successHasAlert ? 'border-amber-500/40' : 'border-white/10'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
              Success Rate Trend
            </h3>
            <div className="mt-1 text-[11px] font-mono text-slate-500">
              Threshold: ±15% vs 3-Period Moving Average
            </div>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider ${
              successHasAlert ? 'text-amber-400' : 'text-[#00FF66]'
            }`}
          >
            {successHasAlert ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                <span>{successAnomalies.length} Anomaly Point(s) (&gt;15% MA)</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Nominal (&le;15% MA)</span>
              </>
            )}
          </div>
        </div>

        <div className="h-[290px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={enrichedSuccess}>
              <defs>
                <linearGradient id="colorSuccess" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={successHasAlert ? '#F59E0B' : '#00FF66'}
                    stopOpacity={0.28}
                  />
                  <stop
                    offset="95%"
                    stopColor={successHasAlert ? '#F59E0B' : '#00FF66'}
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="#64748B"
                fontSize={10}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#64748B"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `${value}%`}
              />
              <Tooltip content={<AnomalyTooltip metricName="Outcome Success" unit="%" />} />
              <Area
                type="monotone"
                dataKey="value"
                name="Success %"
                stroke={successHasAlert ? '#F59E0B' : '#00FF66'}
                fillOpacity={1}
                fill="url(#colorSuccess)"
                strokeWidth={2}
                dot={(dotProps) => (
                  <AnomalyAwareDot
                    key={`suc-dot-${dotProps.index}`}
                    cx={dotProps.cx}
                    cy={dotProps.cy}
                    payload={dotProps.payload}
                    normalColor="#00FF66"
                    alertColor="#EF4444"
                  />
                )}
                activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 1.5 }}
              />
              <Line
                type="monotone"
                dataKey="movingAvg"
                name="3-Period MA"
                stroke="#94A3B8"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] font-mono text-slate-400">
          <span>
            Series: {successHasAlert ? 'Amber Shift (Protocol Variance)' : 'Emerald Nominal'} · Dashed: 3-Period MA
          </span>
          {successHasAlert ? (
            <span className="text-red-400">
              Flagged: {successAnomalies.map((a) => `${a.label} (${a.deviationPct}%)`).join(', ')}
            </span>
          ) : (
            <span className="text-emerald-400">All periods within ±15% band</span>
          )}
        </div>
      </div>
    </div>
  );
};

const COLORS = ['#F59E0B', '#00F5FF', '#00FF66', '#475569'];

export const FundingPieChart: React.FC<{ data: { name: string; value: number }[] }> = ({ data }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="h-[300px] w-full bg-white/5 rounded-xl" />;
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={80}
          paddingAngle={5}
          dataKey="value"
          stroke="none"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            backgroundColor: '#050A15',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '8px',
            fontSize: '10px',
          }}
          formatter={(value: unknown) => `€${Number(value as number).toLocaleString()}`}
        />
        <Legend
          verticalAlign="bottom"
          height={36}
          iconType="circle"
          wrapperStyle={{ fontSize: '10px', paddingTop: '20px' }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
};
