import React, { useMemo, useState } from 'react';
import { Activity, BarChart3, Flame, TrendingUp } from 'lucide-react';
import { IS_COACH_APP } from '../config/appFlavor';
import { todayLocalISO } from './WorkoutView';

const ALL_EXERCISES_KEY = '__ALL__';

function formatShortDate(iso) {
  if (!iso || iso.length < 10) return iso || '';
  const [, m, d] = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${Number(d)} ${months[Number(m) - 1] || m}`;
}

function formatCompactNumber(val) {
  const n = Number(val) || 0;
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString('id-ID');
}

/**
 * Grafik Tren Progres SVG — tajam & terbaca jelas di Light maupun Dark Mode
 */
function TrendLineSVG({ points, unit, accentHex, selectedIdx, onSelectIdx }) {
  if (!points || points.length === 0) {
    return (
      <div className="h-52 rounded-2xl bg-zinc-50 dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-xs font-medium text-zinc-500 px-4 text-center">
        Belum ada data latihan pada periode ini.
      </div>
    );
  }

  const width = 560;
  const height = 228;
  const pad = { top: 34, right: 28, bottom: 36, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = points.map((p) => p.value);
  let minVal = Math.min(...vals);
  let maxVal = Math.max(...vals);
  if (minVal === maxVal) {
    minVal = Math.max(0, Math.floor(minVal * 0.7));
    maxVal = Math.ceil(maxVal * 1.25) || 10;
  } else {
    const margin = (maxVal - minVal) * 0.18;
    minVal = Math.max(0, Math.floor(minVal - margin));
    maxVal = Math.ceil(maxVal + margin);
  }

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1 ? pad.left + plotW / 2 : pad.left + (idx / (points.length - 1)) * plotW;
    const y = pad.top + plotH - ((pt.value - minVal) / (maxVal - minVal || 1)) * plotH;
    return { ...pt, x, y, idx };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${pad.top + plotH} L ${coords[0].x} ${
          pad.top + plotH
        } Z`
      : '';

  const labelStep = Math.max(1, Math.ceil(coords.length / 6));
  const gradId = `trendGrad_${accentHex.replace('#', '')}`;

  return (
    <div className="w-full overflow-hidden rounded-2xl bg-zinc-50 dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 p-2.5">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto select-none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.28" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.33, 0.66, 1].map((r, i) => {
          const y = pad.top + plotH - r * plotH;
          const v = Math.round(minVal + r * (maxVal - minVal));
          return (
            <g key={i}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                className="stroke-zinc-200 dark:stroke-zinc-800"
                strokeWidth="1"
                strokeDasharray={i === 0 ? undefined : '4 4'}
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-zinc-500 dark:fill-zinc-400"
                fontSize="11"
                fontWeight="600"
              >
                {formatCompactNumber(v)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke={accentHex}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c) => {
          const isSelected = selectedIdx === c.idx;
          const showLbl = isSelected || c.idx % labelStep === 0 || c.idx === coords.length - 1;
          return (
            <g
              key={c.idx}
              onClick={() => onSelectIdx?.(c.idx)}
              className="cursor-pointer"
            >
              {/* Invisible hit target for easier mobile tapping */}
              <circle cx={c.x} cy={c.y} r="16" fill="transparent" />

              {isSelected && (
                <circle
                  cx={c.x}
                  cy={c.y}
                  r="9"
                  fill={accentHex}
                  fillOpacity="0.2"
                />
              )}

              <circle
                cx={c.x}
                cy={c.y}
                r={isSelected ? '5.5' : '4.5'}
                className="fill-white dark:fill-obsidian-950"
                stroke={accentHex}
                strokeWidth="2.8"
              />

              {showLbl && (
                <>
                  <text
                    x={c.x}
                    y={c.y - 12}
                    textAnchor="middle"
                    className="fill-zinc-900 dark:fill-zinc-100"
                    fontSize="11.5"
                    fontWeight="800"
                  >
                    {formatCompactNumber(c.value)}
                    {unit}
                  </text>
                  <text
                    x={c.x}
                    y={pad.top + plotH + 20}
                    textAnchor="middle"
                    className="fill-zinc-500 dark:fill-zinc-400"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {formatShortDate(c.date)}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function ProgressView({ activeProfile, sessions, exercises }) {
  const [period, setPeriod] = useState('weekly'); // 'weekly' | 'monthly' | 'all'
  const [anchorDate, setAnchorDate] = useState(todayLocalISO);
  const [selectedExercise, setSelectedExercise] = useState(ALL_EXERCISES_KEY);
  const [metric, setMetric] = useState('calories'); // All: 'calories'|'volume'|'reps' ; Single: 'maxWeight'|'maxReps'|'volume'
  const [selectedPointIdx, setSelectedPointIdx] = useState(null);

  const isCoach = IS_COACH_APP;
  const accentHex = isCoach ? '#f97316' : '#84cc16';

  const periodSessions = useMemo(() => {
    const all = [...(sessions || [])].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    if (period === 'all') return all;

    const end = new Date(`${anchorDate}T23:59:59`);
    const daysBack = period === 'weekly' ? 6 : 29;
    const start = new Date(end);
    start.setDate(start.getDate() - daysBack);
    const startISO = start.toISOString().slice(0, 10);

    return all.filter((s) => s.date >= startISO && s.date <= anchorDate);
  }, [sessions, period, anchorDate]);

  const stats = useMemo(() => {
    let hadir = 0;
    let izin = 0;
    let libur = 0;
    let totalCalories = 0;
    let totalWeightCalories = 0;
    let totalCardioCalories = 0;
    let totalVolume = 0;

    const freqMap = new Map();
    const usedExercises = new Set();

    periodSessions.forEach((s) => {
      if (s.attendance === 'hadir') hadir++;
      else if (s.attendance === 'izin') izin++;
      else if (s.attendance === 'libur') libur++;

      if (s.attendance !== 'hadir') return;

      totalCalories += Number(s.totalCalories) || 0;
      totalWeightCalories += Number(s.weightCalories) || 0;
      totalCardioCalories += Number(s.cardioCalories) || 0;

      const inThisSession = new Set();
      (s.weights || []).forEach((w) => {
        const name = (w.exerciseName || '').trim();
        if (!name) return;
        usedExercises.add(name);
        inThisSession.add(name);
        (w.sets || []).forEach((st) => {
          totalVolume += (Number(st.reps) || 0) * (Number(st.weightKg) || 0);
        });
      });

      inThisSession.forEach((name) => {
        freqMap.set(name, (freqMap.get(name) || 0) + 1);
      });
    });

    const exerciseOptions = Array.from(usedExercises);
    if (exerciseOptions.length === 0) {
      (exercises || []).forEach((e) => exerciseOptions.push(e.name));
    }

    const freqList = Array.from(freqMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return {
      hadir,
      izin,
      libur,
      totalCalories: Math.round(totalCalories),
      totalWeightCalories: Math.round(totalWeightCalories),
      totalCardioCalories: Math.round(totalCardioCalories),
      totalVolume: Math.round(totalVolume),
      exerciseOptions,
      freqList
    };
  }, [periodSessions, exercises]);

  const isAllMode = selectedExercise === ALL_EXERCISES_KEY;

  const handleExerciseChange = (val) => {
    setSelectedExercise(val);
    setSelectedPointIdx(null);
    if (val === ALL_EXERCISES_KEY) {
      if (!['calories', 'volume', 'reps'].includes(metric)) setMetric('calories');
    } else {
      if (!['maxWeight', 'maxReps', 'volume'].includes(metric)) setMetric('maxWeight');
    }
  };

  const trendPoints = useMemo(() => {
    const pts = [];
    if (isAllMode) {
      // Gabungkan per tanggal agar total harian / sesi langsung terlihat
      const byDate = new Map();
      periodSessions.forEach((s) => {
        if (s.attendance !== 'hadir') return;
        const cur = byDate.get(s.date) || {
          date: s.date,
          calories: 0,
          weightCalories: 0,
          cardioCalories: 0,
          volume: 0,
          reps: 0,
          exerciseCount: 0
        };
        cur.calories += Number(s.totalCalories) || 0;
        cur.weightCalories += Number(s.weightCalories) || 0;
        cur.cardioCalories += Number(s.cardioCalories) || 0;
        (s.weights || []).forEach((w) => {
          cur.exerciseCount += 1;
          (w.sets || []).forEach((st) => {
            const r = Number(st.reps) || 0;
            const kg = Number(st.weightKg) || 0;
            cur.reps += r;
            cur.volume += r * kg;
          });
        });
        byDate.set(s.date, cur);
      });

      Array.from(byDate.values()).forEach((d) => {
        const val =
          metric === 'calories'
            ? Math.round(d.calories)
            : metric === 'reps'
            ? Math.round(d.reps)
            : Math.round(d.volume);
        pts.push({
          ...d,
          value: val
        });
      });
      return pts;
    }

    periodSessions.forEach((s) => {
      if (s.attendance !== 'hadir') return;
      const matches = (s.weights || []).filter(
        (w) => (w.exerciseName || '').toLowerCase() === selectedExercise.toLowerCase()
      );
      if (matches.length === 0) return;

      let maxW = 0;
      let maxR = 0;
      let vol = 0;
      matches.forEach((m) => {
        (m.sets || []).forEach((st) => {
          const r = Number(st.reps) || 0;
          const kg = Number(st.weightKg) || 0;
          if (kg > maxW) maxW = kg;
          if (r > maxR) maxR = r;
          vol += r * kg;
        });
      });

      pts.push({
        date: s.date,
        value: metric === 'maxWeight' ? maxW : metric === 'maxReps' ? maxR : Math.round(vol)
      });
    });
    return pts;
  }, [periodSessions, isAllMode, selectedExercise, metric]);

  const activePoint =
    selectedPointIdx !== null && trendPoints[selectedPointIdx]
      ? trendPoints[selectedPointIdx]
      : trendPoints[trendPoints.length - 1] || null;

  const chartUnit = isAllMode
    ? metric === 'calories'
      ? ' kkal'
      : metric === 'reps'
      ? ' rep'
      : ' kg'
    : metric === 'maxReps'
    ? 'x'
    : 'kg';

  const trendSummary = useMemo(() => {
    if (trendPoints.length === 0) return { sum: 0, avg: 0, peak: 0 };
    const sum = trendPoints.reduce((acc, p) => acc + p.value, 0);
    const peak = Math.max(...trendPoints.map((p) => p.value));
    const avg = Math.round(sum / trendPoints.length);
    return { sum: Math.round(sum), avg, peak };
  }, [trendPoints]);

  const maxFreq = Math.max(...stats.freqList.map((f) => f.count), 1);

  return (
    <div className="space-y-4">
      {/* HEADER & FILTER PERIODE */}
      <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-base font-extrabold text-zinc-900 dark:text-white tracking-tight">
              Progres &amp; Kalori
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {activeProfile?.name}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              Hadir {stats.hadir}
            </span>
            {stats.izin > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400">
                Izin {stats.izin}
              </span>
            )}
            {stats.libur > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-400">
                Libur {stats.libur}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-obsidian-950 p-1 rounded-xl">
          {[
            { id: 'weekly', label: '7 Hari' },
            { id: 'monthly', label: '30 Hari' },
            { id: 'all', label: 'Semua' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPeriod(t.id);
                setSelectedPointIdx(null);
              }}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                period === t.id
                  ? 'bg-white dark:bg-obsidian-800 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {period !== 'all' && (
          <div className="flex items-center justify-between gap-3 pt-0.5">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              Sampai Tanggal
            </span>
            <input
              type="date"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
              className="bg-zinc-50 dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-100 outline-none"
            />
          </div>
        )}
      </div>

      {/* KPI RINGKASAN — TOTAL KESELURUHAN */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            <Flame className="w-3.5 h-3.5 text-orange-500" />
            Total Kalori
          </div>
          <div className="text-xl sm:text-2xl font-black tabular-nums text-zinc-900 dark:text-white mt-1 leading-none">
            {stats.totalCalories.toLocaleString('id-ID')}
          </div>
          <div className="text-[10px] font-semibold text-zinc-400 mt-1">kkal terbakar</div>
        </div>

        <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            <Activity className="w-3.5 h-3.5 text-sky-500" />
            Total Volume
          </div>
          <div className="text-xl sm:text-2xl font-black tabular-nums text-zinc-900 dark:text-white mt-1 leading-none">
            {formatCompactNumber(stats.totalVolume)}
          </div>
          <div className="text-[10px] font-semibold text-zinc-400 mt-1">kg terangkat</div>
        </div>

        <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            <TrendingUp className="w-3.5 h-3.5 text-lime-500" />
            Kehadiran
          </div>
          <div className="text-xl sm:text-2xl font-black tabular-nums text-zinc-900 dark:text-white mt-1 leading-none">
            {stats.hadir}x
          </div>
          <div className="text-[10px] font-semibold text-zinc-400 mt-1">sesi selesai</div>
        </div>
      </div>

      {/* GRAFIK TREN PROGRES (SEMUA GERAKAN + PER VARIASI) */}
      <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white tracking-tight">
              Grafik Tren Latihan
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {isAllMode
                ? 'Akumulasi seluruh gerakan & kardio per hari'
                : `Progres khusus variasi ${selectedExercise}`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">
              Cakupan Gerakan
            </label>
            <select
              value={selectedExercise}
              onChange={(e) => handleExerciseChange(e.target.value)}
              className="w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100 outline-none"
            >
              <option value={ALL_EXERCISES_KEY}>Semua Gerakan (Total Sesi)</option>
              {stats.exerciseOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">
              Metrik
            </label>
            <select
              value={metric}
              onChange={(e) => {
                setMetric(e.target.value);
                setSelectedPointIdx(null);
              }}
              className="w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs font-bold text-zinc-900 dark:text-zinc-100 outline-none"
            >
              {isAllMode ? (
                <>
                  <option value="calories">Total Kalori Terbakar (kkal)</option>
                  <option value="volume">Total Volume Beban (kg)</option>
                  <option value="reps">Total Repetisi (rep)</option>
                </>
              ) : (
                <>
                  <option value="maxWeight">Beban Terberat (kg)</option>
                  <option value="maxReps">Repetisi Tertinggi (reps)</option>
                  <option value="volume">Total Volume Sesi (kg)</option>
                </>
              )}
            </select>
          </div>
        </div>

        {/* Strip Ringkasan Grafik */}
        {trendPoints.length > 0 && (
          <div className="grid grid-cols-3 gap-2 bg-zinc-50 dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-2.5 text-center">
            <div>
              <div className="text-[10px] font-semibold text-zinc-500">Total Periode</div>
              <div className="text-xs sm:text-sm font-black tabular-nums text-zinc-900 dark:text-white">
                {trendSummary.sum.toLocaleString('id-ID')}
                {chartUnit}
              </div>
            </div>
            <div className="border-x border-zinc-200 dark:border-zinc-800">
              <div className="text-[10px] font-semibold text-zinc-500">Rata-rata / Hari</div>
              <div className="text-xs sm:text-sm font-black tabular-nums text-zinc-900 dark:text-white">
                {trendSummary.avg.toLocaleString('id-ID')}
                {chartUnit}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-zinc-500">Tertinggi</div>
              <div className="text-xs sm:text-sm font-black tabular-nums text-zinc-900 dark:text-white">
                {trendSummary.peak.toLocaleString('id-ID')}
                {chartUnit}
              </div>
            </div>
          </div>
        )}

        <TrendLineSVG
          points={trendPoints}
          unit={chartUnit}
          accentHex={accentHex}
          selectedIdx={selectedPointIdx ?? (trendPoints.length > 0 ? trendPoints.length - 1 : null)}
          onSelectIdx={setSelectedPointIdx}
        />

        {/* Detail Titik Terpilih (Khusus Mode Semua Gerakan) */}
        {isAllMode && activePoint && (
          <div className="flex items-center justify-between gap-2 flex-wrap px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 text-xs">
            <span className="font-bold text-zinc-700 dark:text-zinc-200">
              Detail {formatShortDate(activePoint.date)}
            </span>
            <div className="flex items-center gap-3 tabular-nums text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
              <span>
                Beban: <b className="text-zinc-900 dark:text-white">{Math.round(activePoint.weightCalories)} kkal</b>
              </span>
              <span>
                Kardio: <b className="text-zinc-900 dark:text-white">{Math.round(activePoint.cardioCalories)} kkal</b>
              </span>
              <span>
                Total: <b className="text-orange-600 dark:text-orange-400">{Math.round(activePoint.calories)} kkal</b>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* FREKUENSI LATIHAN PER GERAKAN */}
      <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
          <div>
            <h3 className="text-sm font-extrabold text-zinc-900 dark:text-white tracking-tight">
              Frekuensi per Gerakan
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Jumlah sesi untuk setiap variasi gerakan
            </p>
          </div>
        </div>

        {stats.freqList.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-6 bg-zinc-50 dark:bg-obsidian-950 rounded-xl border border-zinc-200 dark:border-zinc-800">
            Belum ada catatan latihan beban pada periode ini.
          </p>
        ) : (
          <div className="space-y-2.5">
            {stats.freqList.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-zinc-800 dark:text-zinc-200">{item.name}</span>
                  <span className="font-extrabold tabular-nums text-zinc-600 dark:text-zinc-300">
                    {item.count}x
                  </span>
                </div>
                <div className="h-2 w-full bg-zinc-100 dark:bg-obsidian-950 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isCoach ? 'bg-orange-500' : 'bg-lime-500'
                    }`}
                    style={{ width: `${Math.max(8, (item.count / maxFreq) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
