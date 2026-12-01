import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Dumbbell,
  Edit3,
  Flame,
  Lock,
  Plus,
  QrCode,
  Settings2,
  Trash2,
  X
} from 'lucide-react';
import {
  deleteCardioType,
  deleteExercise,
  deleteWorkoutSession,
  makeUid,
  saveWorkoutSession,
  upsertCardioType,
  upsertExercise
} from '../db/database';
import {
  calcGeneralCardioCalories,
  calcSingleExerciseCalories,
  calcStaticBikeCalories,
  calcTreadmillCalories,
  calculateSessionCalories,
  isStaticBikeCardio
} from '../utils/calories';
import { IS_COACH_APP } from '../config/appFlavor';

const RIR_OPTIONS = [
  { value: '', label: '-' },
  { value: '0', label: '0' },
  { value: '0.5', label: '½' },
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
  { value: '4', label: '4' },
  { value: '5', label: '5' },
  { value: '6', label: '6' },
  { value: '7', label: '7' }
];

const BIKE_LEVELS = Array.from({ length: 15 }, (_, i) => i + 1);

export function todayLocalISO() {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

export default function WorkoutView({
  activeProfile,
  exercises,
  cardioTypes,
  sessions,
  notify,
  onQuickQRSession
}) {
  const [editingId, setEditingId] = useState(null);
  const [date, setDate] = useState(todayLocalISO);
  const [attendance, setAttendance] = useState('hadir');
  const [notes, setNotes] = useState('');
  const [weights, setWeights] = useState([]);
  const [cardios, setCardios] = useState([]);
  const [historyFilter, setHistoryFilter] = useState('all');

  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [exForm, setExForm] = useState({ uid: '', name: '', category: '' });

  const [showCardioModal, setShowCardioModal] = useState(false);
  const [cdForm, setCdForm] = useState({ uid: '', name: '', met: '7.0', isTreadmill: false });

  const isCoach = IS_COACH_APP;

  const primaryBtn = isCoach
    ? 'bg-terracotta-600 hover:bg-terracotta-700 dark:bg-terracotta-500 dark:hover:bg-terracotta-400 text-white dark:text-carbon-950'
    : 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-carbon-950';

  const accentText = isCoach
    ? 'text-terracotta-600 dark:text-terracotta-400'
    : 'text-emerald-700 dark:text-emerald-400';

  useEffect(() => {
    if (!showExerciseModal && !showCardioModal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowExerciseModal(false);
        setShowCardioModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showExerciseModal, showCardioModal]);

  const makeDefaultWeightItem = () => ({
    id: makeUid('wb'),
    exerciseName: exercises[0]?.name || '',
    limbMode: 'bilateral',
    sets: [
      { reps: 10, weightKg: 20, rir: '2' },
      { reps: 10, weightKg: 20, rir: '2' },
      { reps: 10, weightKg: 20, rir: '2' }
    ]
  });

  const makeDefaultCardioItem = () => {
    const first = cardioTypes[0] || { name: 'Treadmill', isTreadmill: true, met: 7.0 };
    const isBike = isStaticBikeCardio(first);
    return {
      id: makeUid('cb'),
      typeName: first.name,
      isTreadmill: !isBike && Boolean(first.isTreadmill),
      isStaticBike: isBike,
      durationMin: 20,
      speedKmh: !isBike && first.isTreadmill ? 6.0 : null,
      inclinePct: !isBike && first.isTreadmill ? 3.0 : null,
      resistanceLevel: isBike ? 5 : null,
      met: first.met || 6.5
    };
  };

  useEffect(() => {
    resetForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile?.uid]);

  const resetForm = () => {
    setEditingId(null);
    setDate(todayLocalISO());
    setAttendance('hadir');
    setNotes('');
    setWeights([makeDefaultWeightItem()]);
    setCardios([]);
  };

  const liveCalories = useMemo(
    () =>
      calculateSessionCalories(
        {
          attendance,
          weights,
          cardios
        },
        activeProfile
      ),
    [attendance, weights, cardios, activeProfile]
  );

  const filteredSessions = useMemo(() => {
    const sorted = [...(sessions || [])].sort(
      (a, b) => (b.date || '').localeCompare(a.date || '') || (b.id || 0) - (a.id || 0)
    );
    if (historyFilter === 'all') return sorted;
    return sorted.filter((s) => s.attendance === historyFilter);
  }, [sessions, historyFilter]);

  const handleAddSet = (wIdx) => {
    setWeights((prev) =>
      prev.map((item, i) => {
        if (i !== wIdx) return item;
        const last = item.sets[item.sets.length - 1] || { reps: 10, weightKg: 20, rir: '2' };
        return { ...item, sets: [...item.sets, { ...last }] };
      })
    );
  };

  const handleUpdateSet = (wIdx, sIdx, field, val) => {
    setWeights((prev) =>
      prev.map((item, i) => {
        if (i !== wIdx) return item;
        const nextSets = item.sets.map((st, j) =>
          j === sIdx ? { ...st, [field]: val === '' ? '' : Number(val) } : st
        );
        return { ...item, sets: nextSets };
      })
    );
  };

  const handleRemoveSet = (wIdx, sIdx) => {
    setWeights((prev) =>
      prev
        .map((item, i) => {
          if (i !== wIdx) return item;
          return { ...item, sets: item.sets.filter((_, j) => j !== sIdx) };
        })
        .filter((item) => item.sets.length > 0)
    );
  };

  const handleCardioSelectChange = (cIdx, selectedVal) => {
    setCardios((prev) =>
      prev.map((c, i) => {
        if (i !== cIdx) return c;
        if (selectedVal === '__custom__') {
          return {
            ...c,
            typeName: 'Kardio Custom',
            isTreadmill: false,
            isStaticBike: false,
            met: 6.5
          };
        }
        const matched = cardioTypes.find((ct) => ct.name === selectedVal);
        if (!matched) return c;
        const isBike = isStaticBikeCardio(matched);
        return {
          ...c,
          typeName: matched.name,
          isTreadmill: !isBike && Boolean(matched.isTreadmill),
          isStaticBike: isBike,
          met: matched.met || 6.5,
          speedKmh: !isBike && matched.isTreadmill ? c.speedKmh ?? 6.0 : null,
          inclinePct: !isBike && matched.isTreadmill ? c.inclinePct ?? 2.0 : null,
          resistanceLevel: isBike ? c.resistanceLevel ?? 5 : null
        };
      })
    );
  };

  const handleSaveSession = async (e) => {
    e.preventDefault();
    if (!activeProfile) {
      notify('Pilih profil aktif terlebih dahulu.', true);
      return;
    }

    try {
      const cleanWeights =
        attendance === 'hadir'
          ? weights
              .map((w) => ({
                id: w.id || makeUid('w'),
                exerciseName: String(w.exerciseName || '').trim(),
                limbMode: w.limbMode === 'unilateral' ? 'unilateral' : 'bilateral',
                sets: (w.sets || [])
                  .map((s) => ({
                    reps: Number(s.reps) || 0,
                    weightKg: Number(s.weightKg) || 0,
                    rir: s.rir === '' || s.rir === null || s.rir === undefined ? '' : String(s.rir)
                  }))
                  .filter((s) => s.reps > 0)
              }))
              .filter((w) => w.exerciseName && w.sets.length > 0)
          : [];

      const cleanCardios =
        attendance === 'hadir'
          ? cardios
              .map((c) => {
                const isBike = isStaticBikeCardio(c);
                return {
                  ...c,
                  typeName: String(c.typeName || '').trim(),
                  isStaticBike: isBike,
                  isTreadmill: !isBike && Boolean(c.isTreadmill),
                  durationMin: Number(c.durationMin) || 0,
                  speedKmh: !isBike && c.isTreadmill ? Number(c.speedKmh) || 0 : null,
                  inclinePct: !isBike && c.isTreadmill ? Number(c.inclinePct) || 0 : null,
                  resistanceLevel: isBike ? Math.max(1, Math.min(15, Number(c.resistanceLevel) || 5)) : null,
                  met: isBike || c.isTreadmill ? null : Number(c.met) || 6.5
                };
              })
              .filter((c) => c.typeName && c.durationMin > 0)
          : [];

      await saveWorkoutSession({
        id: editingId || undefined,
        profileUid: activeProfile.uid,
        date,
        attendance,
        notes,
        readOnly: false,
        weights: cleanWeights,
        cardios: cleanCardios
      });

      const wasEditing = Boolean(editingId);
      resetForm();
      notify(wasEditing ? 'Sesi latihan berhasil diperbarui.' : 'Catatan latihan berhasil disimpan.');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleLoadEdit = (ses) => {
    if (ses.readOnly) {
      notify('Sesi Read-Only dari Coach/PT tidak dapat diedit.', true);
      return;
    }
    setEditingId(ses.id);
    setDate(ses.date);
    setAttendance(ses.attendance || 'hadir');
    setNotes(ses.notes || '');
    setWeights(JSON.parse(JSON.stringify(ses.weights || [])));
    setCardios(JSON.parse(JSON.stringify(ses.cardios || [])));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSession = async (ses) => {
    if (ses.readOnly) {
      notify('Sesi Read-Only dari Coach/PT tidak dapat dihapus.', true);
      return;
    }
    if (!window.confirm(`Hapus catatan sesi tanggal ${ses.date}?`)) return;
    try {
      await deleteWorkoutSession(ses.id);
      if (editingId === ses.id) resetForm();
      notify('Catatan sesi dihapus.');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExerciseSubmit = async (e) => {
    e.preventDefault();
    try {
      await upsertExercise({
        uid: exForm.uid || undefined,
        name: exForm.name,
        category: exForm.category || 'Custom',
        renameHistory: true
      });
      setExForm({ uid: '', name: '', category: '' });
      notify('Daftar variasi gerakan diperbarui.');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleCardioSubmit = async (e) => {
    e.preventDefault();
    try {
      await upsertCardioType({
        uid: cdForm.uid || undefined,
        name: cdForm.name,
        met: Number(cdForm.met) || 6.5,
        isTreadmill: cdForm.isTreadmill
      });
      setCdForm({ uid: '', name: '', met: '7.0', isTreadmill: false });
      notify('Jenis latihan kardio disimpan.');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const inputBase =
    'w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-2 text-ink-900 dark:text-zinc-100 placeholder:text-ink-500/70 dark:placeholder:text-zinc-500';

  return (
    <div className="space-y-5">
      <datalist id="fitsync-exercise-list">
        {exercises.map((ex) => (
          <option key={ex.uid} value={ex.name}>
            {ex.category}
          </option>
        ))}
      </datalist>

      {/* FORM INPUT SESI & ABSENSI HARIAN */}
      <section className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink-900 dark:text-white leading-tight">
              {editingId ? `Edit Sesi (${date})` : 'Catat Sesi Latihan'}
            </h2>
            <p className="text-xs text-ink-500 dark:text-zinc-400 mt-0.5">
              Status kehadiran, set latihan beban, dan kardio harian
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold px-3 min-h-[36px] rounded-lg bg-chalk-100 hover:bg-chalk-200 dark:bg-carbon-800 dark:hover:bg-carbon-700 text-ink-700 dark:text-zinc-200 border border-chalk-300 dark:border-carbon-700"
            >
              Batal Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveSession} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="session-date"
                className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1.5"
              >
                Tanggal Sesi
              </label>
              <input
                id="session-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputBase}
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1.5">
                Status Kehadiran
              </span>
              <div className="grid grid-cols-3 gap-1.5 bg-chalk-100 dark:bg-carbon-950 p-1 rounded-xl border border-chalk-300 dark:border-carbon-700">
                {[
                  {
                    key: 'hadir',
                    label: 'Hadir',
                    activeCls: 'bg-emerald-700 dark:bg-emerald-500 text-white dark:text-carbon-950'
                  },
                  {
                    key: 'izin',
                    label: 'Izin',
                    activeCls: 'bg-amber-600 dark:bg-amber-400 text-white dark:text-carbon-950'
                  },
                  {
                    key: 'libur',
                    label: 'Libur',
                    activeCls: 'bg-sky-700 dark:bg-sky-400 text-white dark:text-carbon-950'
                  }
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={attendance === opt.key}
                    onClick={() => setAttendance(opt.key)}
                    className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                      attendance === opt.key
                        ? opt.activeCls
                        : 'text-ink-500 dark:text-zinc-400 hover:text-ink-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {attendance === 'hadir' && (
            <>
              {/* BAGIAN LATIHAN BEBAN */}
              <div className="pt-4 border-t border-chalk-200 dark:border-carbon-800 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Dumbbell className={`w-4 h-4 ${accentText}`} aria-hidden="true" />
                    <h3 className="text-sm font-bold text-ink-900 dark:text-white">
                      Latihan Beban
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowExerciseModal(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-[36px] rounded-lg bg-chalk-100 hover:bg-chalk-200 dark:bg-carbon-800 dark:hover:bg-carbon-700 text-ink-700 dark:text-zinc-200 border border-chalk-300 dark:border-carbon-700 transition-colors"
                    >
                      <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Kelola
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeights((prev) => [...prev, makeDefaultWeightItem()])}
                      className={`inline-flex items-center gap-1 text-xs font-bold px-3 min-h-[36px] rounded-lg transition-colors ${primaryBtn}`}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Gerakan
                    </button>
                  </div>
                </div>

                {weights.length === 0 ? (
                  <p className="text-xs text-ink-500 dark:text-zinc-400 py-4 text-center bg-chalk-50 dark:bg-carbon-950 rounded-xl border border-dashed border-chalk-300 dark:border-carbon-700">
                    Belum ada gerakan beban. Klik tombol <b>+ Gerakan</b> di atas untuk menambah.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {weights.map((w, wIdx) => {
                      const exKcal = calcSingleExerciseCalories(w, activeProfile);
                      const isUni = w.limbMode === 'unilateral';
                      return (
                        <div
                          key={w.id}
                          className="bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl p-3 space-y-2.5"
                        >
                          <div className="flex items-end gap-2">
                            <div className="flex-1 min-w-0">
                              <label className="block text-[11px] font-semibold text-ink-500 dark:text-zinc-400 mb-1">
                                Nama Gerakan
                              </label>
                              <input
                                type="text"
                                list="fitsync-exercise-list"
                                value={w.exerciseName}
                                onChange={(e) =>
                                  setWeights((prev) =>
                                    prev.map((it, idx) =>
                                      idx === wIdx ? { ...it, exerciseName: e.target.value } : it
                                    )
                                  )
                                }
                                placeholder="Contoh: Bench Press, Bulgarian Split Squat"
                                className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-2 text-ink-900 dark:text-zinc-100"
                              />
                            </div>
                            <span className="text-xs font-bold tabular-nums text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 px-2.5 py-2 rounded-lg whitespace-nowrap">
                              ~{exKcal} kkal
                            </span>
                            <button
                              type="button"
                              aria-label="Hapus blok gerakan"
                              onClick={() =>
                                setWeights((prev) => prev.filter((_, idx) => idx !== wIdx))
                              }
                              className="w-10 h-10 flex items-center justify-center rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 shrink-0"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>

                          {/* Pilihan Bilateral vs Unilateral */}
                          <div className="grid grid-cols-2 gap-1 bg-chalk-200/70 dark:bg-carbon-900 p-1 rounded-lg border border-chalk-300 dark:border-carbon-700">
                            <button
                              type="button"
                              aria-pressed={!isUni}
                              onClick={() =>
                                setWeights((prev) =>
                                  prev.map((it, idx) =>
                                    idx === wIdx ? { ...it, limbMode: 'bilateral' } : it
                                  )
                                )
                              }
                              className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors ${
                                !isUni
                                  ? 'bg-white dark:bg-carbon-800 text-ink-900 dark:text-white shadow-sm'
                                  : 'text-ink-500 dark:text-zinc-400 hover:text-ink-900 dark:hover:text-zinc-200'
                              }`}
                            >
                              Bilateral (2 Sisi)
                            </button>
                            <button
                              type="button"
                              aria-pressed={isUni}
                              onClick={() =>
                                setWeights((prev) =>
                                  prev.map((it, idx) =>
                                    idx === wIdx ? { ...it, limbMode: 'unilateral' } : it
                                  )
                                )
                              }
                              className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors ${
                                isUni
                                  ? 'bg-white dark:bg-carbon-800 text-ink-900 dark:text-white shadow-sm'
                                  : 'text-ink-500 dark:text-zinc-400 hover:text-ink-900 dark:hover:text-zinc-200'
                              }`}
                            >
                              Unilateral (1 Sisi)
                            </button>
                          </div>

                          <div className="grid grid-cols-[40px_1fr_1fr_72px_36px] gap-1.5 text-[11px] font-semibold text-ink-500 dark:text-zinc-400 px-0.5">
                            <span>Set</span>
                            <span>Reps</span>
                            <span>Beban (kg)</span>
                            <span>RIR</span>
                            <span />
                          </div>

                          <div className="space-y-1.5">
                            {w.sets.map((st, sIdx) => (
                              <div
                                key={sIdx}
                                className="grid grid-cols-[40px_1fr_1fr_72px_36px] gap-1.5 items-center"
                              >
                                <div className="text-center text-xs font-bold tabular-nums text-ink-500 dark:text-zinc-400 bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg py-2">
                                  #{sIdx + 1}
                                </div>
                                <input
                                  type="number"
                                  aria-label={`Reps set ${sIdx + 1}`}
                                  min="1"
                                  max="500"
                                  value={st.reps}
                                  onChange={(e) => handleUpdateSet(wIdx, sIdx, 'reps', e.target.value)}
                                  placeholder="Reps"
                                  className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2 py-1.5 text-ink-900 dark:text-zinc-100 font-semibold tabular-nums"
                                />
                                <input
                                  type="number"
                                  aria-label={`Beban kg set ${sIdx + 1}`}
                                  min="0"
                                  max="1000"
                                  step="0.5"
                                  value={st.weightKg}
                                  onChange={(e) =>
                                    handleUpdateSet(wIdx, sIdx, 'weightKg', e.target.value)
                                  }
                                  placeholder="kg"
                                  className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2 py-1.5 text-ink-900 dark:text-zinc-100 font-semibold tabular-nums"
                                />
                                <select
                                  aria-label={`RIR set ${sIdx + 1}`}
                                  value={st.rir ?? ''}
                                  onChange={(e) =>
                                    setWeights((prev) =>
                                      prev.map((item, i) => {
                                        if (i !== wIdx) return item;
                                        const nextSets = item.sets.map((s, j) =>
                                          j === sIdx ? { ...s, rir: e.target.value } : s
                                        );
                                        return { ...item, sets: nextSets };
                                      })
                                    )
                                  }
                                  className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-1.5 py-1.5 text-ink-900 dark:text-zinc-100 font-bold"
                                >
                                  {RIR_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  aria-label={`Hapus set ${sIdx + 1}`}
                                  onClick={() => handleRemoveSet(wIdx, sIdx)}
                                  className="h-9 w-9 flex items-center justify-center rounded-lg bg-white dark:bg-carbon-900 hover:bg-rose-50 dark:hover:bg-rose-500/20 text-ink-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 border border-chalk-300 dark:border-carbon-700"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleAddSet(wIdx)}
                            className={`text-xs font-bold inline-flex items-center gap-1 py-1 hover:underline ${accentText}`}
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            Tambah Set
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* BAGIAN LATIHAN KARDIO */}
              <div className="pt-4 border-t border-chalk-200 dark:border-carbon-800 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <h3 className="text-sm font-bold text-ink-900 dark:text-white">
                      Latihan Kardio
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCardioModal(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-[36px] rounded-lg bg-chalk-100 hover:bg-chalk-200 dark:bg-carbon-800 dark:hover:bg-carbon-700 text-ink-700 dark:text-zinc-200 border border-chalk-300 dark:border-carbon-700 transition-colors"
                    >
                      <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Kelola
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardios((prev) => [...prev, makeDefaultCardioItem()])}
                      className="inline-flex items-center gap-1 text-xs font-bold px-3 min-h-[36px] rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-carbon-950 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Kardio
                    </button>
                  </div>
                </div>

                {cardios.length === 0 ? (
                  <p className="text-xs text-ink-500 dark:text-zinc-400 py-3 text-center bg-chalk-50 dark:bg-carbon-950 rounded-xl border border-dashed border-chalk-300 dark:border-carbon-700">
                    Opsional: klik <b>+ Kardio</b> jika sesi ini mencakup treadmill, sepeda statis, atau lari.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {cardios.map((c, cIdx) => {
                      const inCatalog = cardioTypes.some(
                        (ct) => ct.name.toLowerCase() === (c.typeName || '').toLowerCase()
                      );
                      const isBike = isStaticBikeCardio(c);
                      const estKcal = isBike
                        ? calcStaticBikeCalories(c, activeProfile)
                        : c.isTreadmill
                        ? calcTreadmillCalories(c, activeProfile)
                        : calcGeneralCardioCalories(c, activeProfile);

                      return (
                        <div
                          key={c.id}
                          className="bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl p-3 space-y-2.5"
                        >
                          <div className="flex items-end justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <label className="block text-[11px] font-semibold text-ink-500 dark:text-zinc-400 mb-1">
                                Jenis Kardio
                              </label>
                              <select
                                value={inCatalog ? c.typeName : '__custom__'}
                                onChange={(e) => handleCardioSelectChange(cIdx, e.target.value)}
                                className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-2 text-ink-900 dark:text-zinc-100"
                              >
                                {cardioTypes.map((ct) => (
                                  <option key={ct.uid} value={ct.name}>
                                    {ct.name}
                                  </option>
                                ))}
                                <option value="__custom__">+ Ketik Kardio Custom...</option>
                              </select>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold tabular-nums text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 px-2.5 py-2 rounded-lg whitespace-nowrap">
                                ~{estKcal} kkal
                              </span>
                              <button
                                type="button"
                                aria-label="Hapus blok kardio"
                                onClick={() =>
                                  setCardios((prev) => prev.filter((_, idx) => idx !== cIdx))
                                }
                                className="w-10 h-10 flex items-center justify-center rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 shrink-0"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {!inCatalog && (
                            <div>
                              <label className="block text-[11px] font-semibold text-ink-500 dark:text-zinc-400 mb-1">
                                Nama Kardio Custom
                              </label>
                              <input
                                type="text"
                                value={c.typeName}
                                onChange={(e) =>
                                  setCardios((prev) =>
                                    prev.map((it, i) =>
                                      i === cIdx ? { ...it, typeName: e.target.value } : it
                                    )
                                  )
                                }
                                placeholder="Contoh: Stair Climber / Lompat Tali"
                                className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-2 text-ink-900 dark:text-zinc-100"
                              />
                            </div>
                          )}

                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-ink-500 dark:text-zinc-400 mb-1">
                                Durasi (mnt)
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="600"
                                value={c.durationMin}
                                onChange={(e) =>
                                  setCardios((prev) =>
                                    prev.map((it, i) =>
                                      i === cIdx ? { ...it, durationMin: e.target.value } : it
                                    )
                                  )
                                }
                                className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2.5 py-1.5 text-ink-900 dark:text-zinc-100 font-semibold tabular-nums"
                              />
                            </div>

                            {isBike ? (
                              <div className="col-span-2">
                                <label className="block text-[11px] font-semibold text-ink-500 dark:text-zinc-400 mb-1">
                                  Level Pemberat (1 sampai 15)
                                </label>
                                <select
                                  value={c.resistanceLevel ?? 5}
                                  onChange={(e) =>
                                    setCardios((prev) =>
                                      prev.map((it, i) =>
                                        i === cIdx
                                          ? { ...it, resistanceLevel: Number(e.target.value) }
                                          : it
                                      )
                                    )
                                  }
                                  className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2.5 py-1.5 text-ink-900 dark:text-zinc-100 font-bold"
                                >
                                  {BIKE_LEVELS.map((lv) => (
                                    <option key={lv} value={lv}>
                                      Level {lv} {lv <= 4 ? '(Ringan)' : lv <= 9 ? '(Sedang)' : lv <= 12 ? '(Berat)' : '(Maksimal)'}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : c.isTreadmill ? (
                              <>
                                <div>
                                  <label className="block text-[11px] font-semibold text-ink-500 dark:text-zinc-400 mb-1">
                                    Speed (km/j)
                                  </label>
                                  <input
                                    type="number"
                                    min="0.5"
                                    max="30"
                                    step="0.1"
                                    value={c.speedKmh ?? 6}
                                    onChange={(e) =>
                                      setCardios((prev) =>
                                        prev.map((it, i) =>
                                          i === cIdx ? { ...it, speedKmh: e.target.value } : it
                                        )
                                      )
                                    }
                                    className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2.5 py-1.5 text-ink-900 dark:text-zinc-100 font-semibold tabular-nums"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-ink-500 dark:text-zinc-400 mb-1">
                                    Incline (%)
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    max="30"
                                    step="0.5"
                                    value={c.inclinePct ?? 0}
                                    onChange={(e) =>
                                      setCardios((prev) =>
                                        prev.map((it, i) =>
                                          i === cIdx ? { ...it, inclinePct: e.target.value } : it
                                        )
                                      )
                                    }
                                    className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2.5 py-1.5 text-ink-900 dark:text-zinc-100 font-semibold tabular-nums"
                                  />
                                </div>
                              </>
                            ) : (
                              <>
                                <div>
                                  <label className="block text-[11px] font-semibold text-ink-500 dark:text-zinc-400 mb-1">
                                    Intensitas MET
                                  </label>
                                  <input
                                    type="number"
                                    min="1.5"
                                    max="20"
                                    step="0.1"
                                    value={c.met ?? 6.5}
                                    onChange={(e) =>
                                      setCardios((prev) =>
                                        prev.map((it, i) =>
                                          i === cIdx ? { ...it, met: e.target.value } : it
                                        )
                                      )
                                    }
                                    className="w-full bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2.5 py-1.5 text-ink-900 dark:text-zinc-100 font-semibold tabular-nums"
                                  />
                                </div>
                                <div className="flex items-end pb-1.5">
                                  <label className="flex items-center gap-1.5 text-xs text-ink-700 dark:text-zinc-300 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={c.isTreadmill}
                                      onChange={(e) =>
                                        setCardios((prev) =>
                                          prev.map((it, i) =>
                                            i === cIdx
                                              ? {
                                                  ...it,
                                                  isTreadmill: e.target.checked,
                                                  speedKmh: e.target.checked ? 6.0 : null,
                                                  inclinePct: e.target.checked ? 2.0 : null
                                                }
                                              : it
                                          )
                                        )
                                      }
                                      className="accent-emerald-600 w-4 h-4"
                                    />
                                    Speed+Incline
                                  </label>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* LIVE READOUT KALORI SESI */}
              <div className="bg-chalk-100 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl p-4 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="text-xs font-bold text-ink-900 dark:text-white flex items-center gap-1.5">
                    <Flame className={`w-4 h-4 ${accentText}`} aria-hidden="true" />
                    Estimasi Kalori Sesi Ini
                  </div>
                  <div className="text-xs text-ink-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                    Beban {liveCalories.weightCalories} kkal, Kardio {liveCalories.cardioCalories} kkal
                  </div>
                </div>
                <div className={`font-display text-3xl font-bold tabular-nums leading-none ${accentText}`}>
                  {liveCalories.totalCalories}{' '}
                  <span className="text-sm font-sans font-semibold text-ink-500 dark:text-zinc-400">
                    kkal
                  </span>
                </div>
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="session-notes"
              className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1.5"
            >
              Catatan Evaluasi Sesi (Opsional)
            </label>
            <textarea
              id="session-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan form, target beban berikutnya, atau kondisi fisik..."
              className={inputBase}
            />
          </div>

          <button
            type="submit"
            className={`w-full min-h-[48px] py-3 rounded-xl font-bold text-sm transition-colors active:scale-[0.99] ${primaryBtn}`}
          >
            {editingId ? 'Perbarui Catatan Sesi' : 'Simpan Catatan Hari Ini'}
          </button>
        </form>
      </section>

      {/* RIWAYAT SESI LATIHAN & ABSENSI */}
      <section className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink-900 dark:text-white leading-tight">
              Riwayat Sesi
            </h2>
            <p className="text-xs text-ink-500 dark:text-zinc-400 mt-0.5">
              {activeProfile?.name} ({filteredSessions.length} catatan)
            </p>
          </div>
          <select
            aria-label="Filter status riwayat"
            value={historyFilter}
            onChange={(e) => setHistoryFilter(e.target.value)}
            className="bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-1.5 text-xs font-bold text-ink-900 dark:text-zinc-100"
          >
            <option value="all">Semua Status</option>
            <option value="hadir">Hadir</option>
            <option value="izin">Izin</option>
            <option value="libur">Libur</option>
          </select>
        </div>

        {filteredSessions.length === 0 ? (
          <p className="text-xs text-ink-500 dark:text-zinc-400 text-center py-8 bg-chalk-50 dark:bg-carbon-950 rounded-xl border border-chalk-200 dark:border-carbon-800">
            Belum ada riwayat sesi untuk filter ini. Simpan sesi pertama Anda pada formulir di atas.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredSessions.map((s) => {
              const attStyle =
                s.attendance === 'hadir'
                  ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30'
                  : s.attendance === 'izin'
                  ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/30'
                  : 'bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-500/30';

              return (
                <article
                  key={s.id}
                  className={`bg-chalk-50 dark:bg-carbon-950 border rounded-xl p-3.5 ${
                    s.readOnly
                      ? 'border-amber-400/70 dark:border-amber-500/40'
                      : 'border-chalk-300 dark:border-carbon-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-base tracking-wide tabular-nums text-ink-900 dark:text-white">
                        {s.date}
                      </span>
                      <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-md border ${attStyle}`}>
                        {s.attendance}
                      </span>
                      {s.readOnly && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Read-Only (PT)
                        </span>
                      )}
                      {!s.readOnly && s.source === 'qr_client' && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-500/30">
                          Sync Client
                        </span>
                      )}
                    </div>

                    {s.attendance === 'hadir' && (
                      <span className={`font-display text-lg font-bold tabular-nums ${accentText}`}>
                        {s.totalCalories || 0} kkal
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 text-xs text-ink-700 dark:text-zinc-300">
                    {(s.weights || []).map((w, idx) => (
                      <div key={idx} className="tabular-nums">
                        <span className="font-bold text-ink-900 dark:text-white">{w.exerciseName}:</span>{' '}
                        {(w.sets || []).map((st) => `${st.reps}x${st.weightKg}kg`).join(', ')}
                      </div>
                    ))}
                    {(s.cardios || []).map((c, idx) => (
                      <div key={idx} className="text-sky-800 dark:text-sky-300 tabular-nums">
                        <span className="font-bold">{c.typeName}:</span> {c.durationMin} mnt{' '}
                        {c.isTreadmill
                          ? `(${c.speedKmh} km/j, Incline ${c.inclinePct}%)`
                          : c.isStaticBike
                          ? `(Level ${c.resistanceLevel || 5})`
                          : `(MET ${c.met || 6})`}{' '}
                        ~{c.calories} kkal
                      </div>
                    ))}
                    {s.notes && (
                      <p className="text-ink-500 dark:text-zinc-400 italic pt-1">"{s.notes}"</p>
                    )}
                  </div>

                  {s.readOnly ? (
                    <div className="mt-3 pt-2.5 border-t border-chalk-200 dark:border-carbon-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Catatan kiriman Coach/PT hanya dapat dilihat di riwayat dan grafik.
                    </div>
                  ) : (
                    <div className="mt-3 pt-2.5 border-t border-chalk-200 dark:border-carbon-800 flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleLoadEdit(s)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-[36px] rounded-lg bg-white dark:bg-carbon-850 hover:bg-chalk-200 dark:hover:bg-carbon-800 text-ink-900 dark:text-zinc-100 border border-chalk-300 dark:border-carbon-700"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickQRSession?.(s.id)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-[36px] rounded-lg bg-white dark:bg-carbon-850 hover:bg-chalk-200 dark:hover:bg-carbon-800 border border-chalk-300 dark:border-carbon-700 ${accentText}`}
                      >
                        <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                        QR Sesi Ini
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(s)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 min-h-[36px] rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Hapus
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* MODAL KELOLA VARIASI GERAKAN BEBAN CUSTOM */}
      {showExerciseModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exercise-modal-title"
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3
                  id="exercise-modal-title"
                  className="font-display font-bold uppercase tracking-wide text-xl text-ink-900 dark:text-white"
                >
                  Kelola Variasi Gerakan
                </h3>
                <p className="text-xs text-ink-500 dark:text-zinc-400">
                  Tambah, ubah, atau hapus daftar gerakan beban
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal variasi gerakan"
                onClick={() => {
                  setShowExerciseModal(false);
                  setExForm({ uid: '', name: '', category: '' });
                }}
                className="w-9 h-9 rounded-lg bg-chalk-100 hover:bg-chalk-200 dark:bg-carbon-800 dark:hover:bg-carbon-700 text-ink-700 dark:text-zinc-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleExerciseSubmit} className="space-y-2.5 mb-4">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={exForm.name}
                  onChange={(e) => setExForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Nama Gerakan"
                  className={inputBase}
                />
                <input
                  type="text"
                  value={exForm.category}
                  onChange={(e) => setExForm((f) => ({ ...f, category: e.target.value }))}
                  placeholder="Otot (Chest/Legs)"
                  className={inputBase}
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className={`flex-1 min-h-[40px] py-2 rounded-lg text-xs font-bold transition-colors ${primaryBtn}`}
                >
                  {exForm.uid ? 'Simpan Perubahan Nama' : '+ Tambah Variasi Gerakan'}
                </button>
                {exForm.uid && (
                  <button
                    type="button"
                    onClick={() => setExForm({ uid: '', name: '', category: '' })}
                    className="px-3 min-h-[40px] rounded-lg text-xs font-semibold bg-chalk-100 dark:bg-carbon-800 text-ink-700 dark:text-zinc-300"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>

            <div className="flex flex-wrap gap-2">
              {exercises.map((ex) => (
                <div
                  key={ex.uid}
                  className="inline-flex items-center gap-1.5 bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 px-3 py-1.5 rounded-lg text-xs"
                >
                  <span className="font-semibold text-ink-900 dark:text-zinc-100">{ex.name}</span>
                  <span className="text-ink-500 dark:text-zinc-500">({ex.category})</span>
                  <button
                    type="button"
                    aria-label={`Edit ${ex.name}`}
                    onClick={() => setExForm({ uid: ex.uid, name: ex.name, category: ex.category })}
                    className="p-1 text-ink-500 hover:text-emerald-700 dark:text-zinc-400 dark:hover:text-emerald-400"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${ex.name}`}
                    onClick={() => deleteExercise(ex.uid)}
                    className="p-1 text-ink-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL KELOLA KARDIO CUSTOM */}
      {showCardioModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cardio-modal-title"
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3
                  id="cardio-modal-title"
                  className="font-display font-bold uppercase tracking-wide text-xl text-ink-900 dark:text-white"
                >
                  Kelola Jenis Kardio
                </h3>
                <p className="text-xs text-ink-500 dark:text-zinc-400">
                  Tambah atau ubah jenis latihan kardio
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal jenis kardio"
                onClick={() => setShowCardioModal(false)}
                className="w-9 h-9 rounded-lg bg-chalk-100 hover:bg-chalk-200 dark:bg-carbon-800 dark:hover:bg-carbon-700 text-ink-700 dark:text-zinc-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCardioSubmit} className="space-y-2.5 mb-4">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={cdForm.name}
                  onChange={(e) => setCdForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Contoh: Rowing / HIIT"
                  className={inputBase}
                />
                <input
                  type="number"
                  min="1.5"
                  max="20"
                  step="0.1"
                  required
                  value={cdForm.met}
                  onChange={(e) => setCdForm((f) => ({ ...f, met: e.target.value }))}
                  placeholder="MET (misal 7.0)"
                  className={inputBase}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-700 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cdForm.isTreadmill}
                  onChange={(e) => setCdForm((f) => ({ ...f, isTreadmill: e.target.checked }))}
                  className="accent-emerald-600 w-4 h-4"
                />
                Gunakan parameter Kecepatan (km/jam) dan Incline (%)
              </label>
              <button
                type="submit"
                className="w-full min-h-[40px] py-2 rounded-lg text-xs font-bold bg-sky-700 hover:bg-sky-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-carbon-950 transition-colors"
              >
                {cdForm.uid ? 'Perbarui Jenis Kardio' : '+ Simpan Jenis Kardio'}
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {cardioTypes.map((cd) => (
                <div
                  key={cd.uid}
                  className="inline-flex items-center gap-1.5 bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 px-3 py-1.5 rounded-lg text-xs"
                >
                  <span className="font-semibold text-ink-900 dark:text-zinc-100">{cd.name}</span>
                  <span className="text-ink-500 dark:text-zinc-500">
                    ({cd.isTreadmill ? 'Speed+Incline' : `MET ${cd.met}`})
                  </span>
                  <button
                    type="button"
                    aria-label={`Edit ${cd.name}`}
                    onClick={() =>
                      setCdForm({
                        uid: cd.uid,
                        name: cd.name,
                        met: String(cd.met || 6.5),
                        isTreadmill: Boolean(cd.isTreadmill)
                      })
                    }
                    className="p-1 text-ink-500 hover:text-sky-700 dark:text-zinc-400 dark:hover:text-sky-400"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  {cardioTypes.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Hapus ${cd.name}`}
                      onClick={() =>
                        deleteCardioType(cd.uid).catch((err) => notify(err.message, true))
                      }
                      className="p-1 text-ink-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
