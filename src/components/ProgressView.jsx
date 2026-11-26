import React, { useMemo, useState } from 'react';
import { BarChart3, Flame, TrendingUp } from 'lucide-react';
import { todayLocalISO } from './WorkoutView';

function formatShortDate(iso) {
  if (!iso || iso.length < 10) return iso || '';
  const [, m, d] = iso.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${Number(d)} ${months[Number(m) - 1] || m}`;
}

/**
 * Grafik Tren Progres SVG Offline (Mulus di layar Retina iOS Safari & Android)
 */
function TrendLineSVG({ points, unit }) {
  if (!points || points.length === 0) {
    return (
      <div className="h-48 rounded-xl bg-slate-950/70 border border-slate-800/80 flex items-center justify-center text-xs text-slate-500 px-4 text-center">
        Belum ada catatan gerakan ini pada periode terpilih.
      </div>
    );
  }

  const width = 560;
  const height = 210;
  const pad = { top: 28, right: 24, bottom: 34, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const vals = points.map((p) => p.value);
  let minVal = Math.min(...vals);
  let maxVal = Math.max(...vals);
  if (minVal === maxVal) {
    minVal = Math.max(0, minVal - 5);
    maxVal = maxVal + 5;
  } else {
    const margin = (maxVal - minVal) * 0.15;
    minVal = Math.max(0, Math.floor(minVal - margin));
    maxVal = Math.ceil(maxVal + margin);
  }

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1 ? pad.left + plotW / 2 : pad.left + (idx / (points.length - 1)) * plotW;
    const y = pad.top + plotH - ((pt.value - minVal) / (maxVal - minVal || 1)) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${pad.top + plotH} L ${coords[0].x} ${
          pad.top + plotH
        } Z`
      : '';

  const labelStep = Math.max(1, Math.ceil(coords.length / 6));

  return (
    <div className="w-full overflow-hidden rounded-xl bg-slate-950/80 border border-slate-800 p-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        <defs>
          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.33, 0.66, 1].map((r, i) => {
          const y = pad.top + plotH - r * plotH;
          const v = Math.round((minVal + r * (maxVal - minVal)) * 10) / 10;
          return (
            <g key={i}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#1e293b" strokeWidth="1" />
              <text x={pad.left - 7} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="11">
                {v}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#trendGrad)" />}
        {coords.length > 1 && (
          <path d={linePath} fill="none" stroke="#10b981" strokeWidth="2.8" strokeLinecap="round" />
        )}

        {coords.map((c, idx) => {
          const showLbl = idx % labelStep === 0 || idx === coords.length - 1;
          return (
            <g key={idx}>
              <circle cx={c.x} cy={c.y} r="4.5" fill="#0b1120" stroke="#10b981" strokeWidth="2.5" />
              {showLbl && (
                <>
                  <text
                    x={c.x}
                    y={c.y - 9}
                    textAnchor="middle"
                    fill="#ecfdf5"
                    fontSize="11"
                    fontWeight="bold"
                  >
                    {c.value}
                    {unit}
                  </text>
                  <text
                    x={c.x}
                    y={pad.top + plotH + 18}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10.5"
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
  const [selectedExercise, setSelectedExercise] = useState('');
  const [metric, setMetric] = useState('maxWeight'); // 'maxWeight' | 'maxReps' | 'volume'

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
    let totalVolume = 0;

    const freqMap = new Map();
    const caloriesByDate = new Map();
    const usedExercises = new Set();

    periodSessions.forEach((s) => {
      if (s.attendance === 'hadir') hadir++;
      else if (s.attendance === 'izin') izin++;
      else if (s.attendance === 'libur') libur++;

      if (s.attendance !== 'hadir') return;

      const kcal = Number(s.totalCalories) || 0;
      totalCalories += kcal;
      caloriesByDate.set(s.date, (caloriesByDate.get(s.date) || 0) + kcal);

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

    const dailyCalories = Array.from(caloriesByDate.entries()).map(([date, calories]) => ({
      date,
      calories
    }));

    return {
      hadir,
      izin,
      libur,
      totalCalories,
      totalVolume: Math.round(totalVolume),
      exerciseOptions,
      freqList,
      dailyCalories
    };
  }, [periodSessions, exercises]);

  const activeExName =
    selectedExercise && stats.exerciseOptions.includes(selectedExercise)
      ? selectedExercise
      : stats.exerciseOptions[0] || '';

  const trendPoints = useMemo(() => {
    if (!activeExName) return [];
    const pts = [];
    periodSessions.forEach((s) => {
      if (s.attendance !== 'hadir') return;
      const matches = (s.weights || []).filter(
        (w) => (w.exerciseName || '').toLowerCase() === activeExName.toLowerCase()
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
  }, [periodSessions, activeExName, metric]);

  const maxFreq = Math.max(...stats.freqList.map((f) => f.count), 1);
  const maxDayKcal = Math.max(...stats.dailyCalories.map((d) => d.calories), 100);

  return (
    <div className="space-y-4">
      {/* FILTER PERIODE MINGGUAN / BULANAN */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-white">Rekap &amp; Grafik Progress</h2>
          <p className="text-xs text-slate-400">
            Profil aktif: <span className="text-slate-200 font-semibold">{activeProfile?.name}</span>
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {[
            { id: 'weekly', label: 'Mingguan (7 Hr)' },
            { id: 'monthly', label: 'Bulanan (30 Hr)' },
            { id: 'all', label: 'Semua Waktu' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPeriod(t.id)}
              className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                period === t.id
                  ? 'bg-slate-800 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Tanggal Acuan Akhir
            </label>
            <input
              type="date"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
              disabled={period === 'all'}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none disabled:opacity-50"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap pb-1">
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              Hadir: {stats.hadir}
            </span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              Izin: {stats.izin}
            </span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
              Libur: {stats.libur}
            </span>
          </div>
        </div>
      </div>

      {/* KPI RINGKASAN */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5">
          <div className="text-[11px] text-slate-400">Sesi Hadir</div>
          <div className="text-xl font-extrabold text-emerald-400 mt-0.5">{stats.hadir}x</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5">
          <div className="text-[11px] text-slate-400">Estimasi Kalori</div>
          <div className="text-xl font-extrabold text-amber-400 mt-0.5">
            {stats.totalCalories.toLocaleString('id-ID')} <span className="text-xs">kkal</span>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5">
          <div className="text-[11px] text-slate-400">Volume Beban</div>
          <div className="text-xl font-extrabold text-sky-400 mt-0.5">
            {stats.totalVolume.toLocaleString('id-ID')} <span className="text-xs">kg</span>
          </div>
        </div>
      </div>

      {/* GRAFIK TREN KENAIKAN BEBAN ATAU REPETISI */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <div>
            <h3 className="text-sm font-bold text-white">Grafik Tren Progres Gerakan</h3>
            <p className="text-xs text-slate-400">Kenaikan beban maksimum, repetisi, atau volume</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Variasi Gerakan
            </label>
            <select
              value={activeExName}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
            >
              {stats.exerciseOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Metrik Progres
            </label>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
            >
              <option value="maxWeight">Beban Terberat (kg)</option>
              <option value="maxReps">Repetisi Tertinggi (reps)</option>
              <option value="volume">Total Volume Sesi (kg)</option>
            </select>
          </div>
        </div>

        <TrendLineSVG points={trendPoints} unit={metric === 'maxReps' ? 'x' : 'kg'} />
      </div>

      {/* TOTAL FREKUENSI LATIHAN PER GERAKAN */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-sky-400" />
          <div>
            <h3 className="text-sm font-bold text-white">Total Frekuensi Latihan per Gerakan</h3>
            <p className="text-xs text-slate-400">Jumlah sesi latihan untuk tiap gerakan</p>
          </div>
        </div>

        {stats.freqList.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6 bg-slate-950/60 rounded-xl border border-slate-800/70">
            Belum ada frekuensi latihan beban pada periode ini.
          </p>
        ) : (
          <div className="space-y-2.5">
            {stats.freqList.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-200">{item.name}</span>
                  <span className="font-bold text-sky-400">{item.count}x sesi</span>
                </div>
                <div className="h-2.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 rounded-full"
                    style={{ width: `${Math.max(8, (item.count / maxFreq) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* GRAFIK ESTIMASI KALORI HARIAN */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-amber-400" />
          <div>
            <h3 className="text-sm font-bold text-white">Estimasi Kalori Terbakar per Hari</h3>
            <p className="text-xs text-slate-400">Akumulasi latihan beban + kardio</p>
          </div>
        </div>

        {stats.dailyCalories.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6 bg-slate-950/60 rounded-xl border border-slate-800/70">
            Belum ada estimasi kalori pada periode ini.
          </p>
        ) : (
          <div className="flex items-end gap-2 h-44 pt-6 pb-2 px-3 bg-slate-950/80 border border-slate-800 rounded-xl overflow-x-auto">
            {stats.dailyCalories.map((d) => {
              const pct = Math.max(8, Math.round((d.calories / maxDayKcal) * 100));
              return (
                <div
                  key={d.date}
                  className="flex flex-col items-center justify-end h-full min-w-[44px] flex-1"
                >
                  <span className="text-[10px] font-bold text-amber-300 mb-1">{d.calories}</span>
                  <div className="w-full max-w-[28px] bg-slate-900 rounded-t-md flex items-end h-28">
                    <div
                      className="w-full bg-gradient-to-t from-amber-600 to-amber-400 rounded-t-md"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1.5 whitespace-nowrap">
                    {formatShortDate(d.date)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
