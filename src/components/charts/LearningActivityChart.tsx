import React, { useState } from 'react';
import type { LearningActivityPoint } from '../../types/curriculum.ts';

interface LearningActivityChartProps {
  weeklyData: LearningActivityPoint[];
  monthlyData: LearningActivityPoint[];
}

export function LearningActivityChart({
  weeklyData,
  monthlyData,
}: LearningActivityChartProps) {
  const [period, setPeriod] = useState<'mingguan' | 'bulanan'>('mingguan');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const data = period === 'mingguan' ? weeklyData : monthlyData;
  const maxVal = Math.max(...data.map((d) => Math.max(d.jurnal, d.target)), 10);

  return (
    <div className="rounded-xl border border-[#DCE8E1] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDF4EF] pb-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#0E4B35]">
            Grafik Aktivitas Pembelajaran
          </h2>
          <p className="mt-0.5 text-xs text-[#557063]">
            Perbandingan jurnal pembelajaran masuk terhadap target kurikuler dan persentase kehadiran santri.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#F1F7F4] p-1">
          <button
            type="button"
            onClick={() => setPeriod('mingguan')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              period === 'mingguan'
                ? 'bg-[#0E4B35] text-white shadow-sm'
                : 'text-[#486256] hover:text-[#0E4B35]'
            }`}
          >
            Mingguan
          </button>
          <button
            type="button"
            onClick={() => setPeriod('bulanan')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              period === 'bulanan'
                ? 'bg-[#0E4B35] text-white shadow-sm'
                : 'text-[#486256] hover:text-[#0E4B35]'
            }`}
          >
            Bulanan
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-[#486256]">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0E4B35]" aria-hidden="true" />
          <span>Jurnal Terkumpul</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#C99A2E]" aria-hidden="true" />
          <span>Target Jurnal</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#78B495]" aria-hidden="true" />
          <span>Kehadiran Santri (%)</span>
        </div>
      </div>

      {/* Bar Chart Area */}
      <div className="mt-6 grid grid-cols-5 gap-3 sm:gap-5" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
        {data.map((point, index) => {
          const jurnalHeight = Math.round((point.jurnal / maxVal) * 160);
          const targetHeight = Math.round((point.target / maxVal) * 160);
          const isHovered = hoveredIndex === index;

          return (
            <div
              key={point.label}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
              className="group relative flex flex-col items-center"
            >
              {/* Hover Tooltip */}
              {isHovered && (
                <div className="absolute -top-14 z-10 w-36 rounded-lg border border-[#DCE8E1] bg-[#082B1E] px-3 py-2 text-[11px] text-white shadow-md">
                  <p className="font-semibold text-[#DFB54E]">{point.label}</p>
                  <p className="mt-0.5 tabular-nums">Jurnal: {point.jurnal} / {point.target}</p>
                  <p className="tabular-nums">Hadir: {point.kehadiran}%</p>
                </div>
              )}

              <div className="flex h-[176px] w-full items-end justify-center gap-1.5 rounded-lg bg-[#F8FBF9] px-2 pt-3">
                <div
                  className="w-4 rounded-t bg-[#0E4B35] transition-all duration-200 group-hover:bg-[#166649] sm:w-5"
                  style={{ height: `${Math.max(jurnalHeight, 10)}px` }}
                  title={`Jurnal: ${point.jurnal}`}
                />
                <div
                  className="w-2.5 rounded-t bg-[#DFB54E] transition-all duration-200 sm:w-3"
                  style={{ height: `${Math.max(targetHeight, 10)}px` }}
                  title={`Target: ${point.target}`}
                />
              </div>

              <div className="mt-2.5 text-center">
                <p className="text-xs font-semibold text-[#0E4B35]">{point.label}</p>
                <p className="font-mono text-[11px] tabular-nums text-[#5A7568]">
                  {point.jurnal} · {point.kehadiran}%
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
