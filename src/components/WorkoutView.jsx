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
  calcTreadmillCalories,
  calculateSessionCalories
} from '../utils/calories';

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

  // Modal Kelola Gerakan Custom & Kardio Custom
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [exForm, setExForm] = useState({ uid: '', name: '', category: '' });

  const [showCardioModal, setShowCardioModal] = useState(false);
  const [cdForm, setCdForm] = useState({ uid: '', name: '', met: '7.0', isTreadmill: false });

  const makeDefaultWeightItem = () => ({
    id: makeUid('wb'),
    exerciseName: exercises[0]?.name || '',
    sets: [
      { reps: 10, weightKg: 20 },
      { reps: 10, weightKg: 20 },
      { reps: 10, weightKg: 20 }
    ]
  });

  const makeDefaultCardioItem = () => {
    const first = cardioTypes[0] || { name: 'Treadmill', isTreadmill: true, met: 7.0 };
    return {
      id: makeUid('cb'),
      typeName: first.name,
      isTreadmill: Boolean(first.isTreadmill),
      durationMin: 20,
      speedKmh: first.isTreadmill ? 6.0 : null,
      inclinePct: first.isTreadmill ? 3.0 : null,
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
        const last = item.sets[item.sets.length - 1] || { reps: 10, weightKg: 20 };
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
    setWeights((prev) => {
      const next = prev
        .map((item, i) => {
          if (i !== wIdx) return item;
          return { ...item, sets: item.sets.filter((_, j) => j !== sIdx) };
        })
        .filter((item) => item.sets.length > 0);
      return next;
    });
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
            met: 6.5
          };
        }
        const matched = cardioTypes.find((ct) => ct.name === selectedVal);
        if (!matched) return c;
        return {
          ...c,
          typeName: matched.name,
          isTreadmill: Boolean(matched.isTreadmill),
          met: matched.met || 6.5,
          speedKmh: matched.isTreadmill ? c.speedKmh ?? 6.0 : null,
          inclinePct: matched.isTreadmill ? c.inclinePct ?? 2.0 : null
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
                sets: (w.sets || [])
                  .map((s) => ({
                    reps: Number(s.reps) || 0,
                    weightKg: Number(s.weightKg) || 0
                  }))
                  .filter((s) => s.reps > 0)
              }))
              .filter((w) => w.exerciseName && w.sets.length > 0)
          : [];

      const cleanCardios =
        attendance === 'hadir'
          ? cardios
              .map((c) => ({
                ...c,
                typeName: String(c.typeName || '').trim(),
                durationMin: Number(c.durationMin) || 0,
                speedKmh: c.isTreadmill ? Number(c.speedKmh) || 0 : null,
                inclinePct: c.isTreadmill ? Number(c.inclinePct) || 0 : null,
                met: c.isTreadmill ? null : Number(c.met) || 6.5
              }))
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
      notify(wasEditing ? 'Sesi latihan berhasil diperbarui!' : 'Catatan latihan berhasil disimpan!');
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

  // Exercise Modal Submit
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

  // Cardio Modal Submit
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

  return (
    <div className="space-y-4">
      {/* Datalist saran cepat untuk variasi gerakan */}
      <datalist id="fitsync-exercise-list">
        {exercises.map((ex) => (
          <option key={ex.uid} value={ex.name}>
            {ex.category}
          </option>
        ))}
      </datalist>

      {/* FORM INPUT SESI & ABSENSI HARIAN */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-white">
              {editingId ? `Edit Sesi Latihan (${date})` : 'Pencatatan Latihan & Absensi Harian'}
            </h2>
            <p className="text-xs text-slate-400">
              Pilih status kehadiran, catat variasi gerakan beban custom &amp; kardio
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
            >
              Batal Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveSession} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Tanggal Sesi</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-slate-100 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                Status Absensi Harian
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'hadir', label: 'Hadir', activeCls: 'border-emerald-500 bg-emerald-500/15 text-emerald-300' },
                  { key: 'izin', label: 'Izin', activeCls: 'border-amber-500 bg-amber-500/15 text-amber-300' },
                  { key: 'libur', label: 'Libur', activeCls: 'border-sky-500 bg-sky-500/15 text-sky-300' }
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setAttendance(opt.key)}
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition ${
                      attendance === opt.key
                        ? opt.activeCls
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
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
              <div className="pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                      <Dumbbell className="w-4 h-4 text-emerald-400" />
                      Latihan Beban (Weight Training)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Ketik gerakan baru langsung atau kelola daftar gerakan custom
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowExerciseModal(true)}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      Kelola Gerakan
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeights((prev) => [...prev, makeDefaultWeightItem()])}
                      className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Gerakan
                    </button>
                  </div>
                </div>

                {weights.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    Belum ada gerakan beban pada sesi ini.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {weights.map((w, wIdx) => (
                      <div
                        key={w.id}
                        className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2.5"
                      >
                        <div className="flex items-end gap-2">
                          <div className="flex-1">
                            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                              Nama Variasi Gerakan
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
                              placeholder="Ketik bebas, misal: Bulgarian Split Squat"
                              className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg px-3 py-2 text-slate-100 outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setWeights((prev) => prev.filter((_, idx) => idx !== wIdx))
                            }
                            className="p-2 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/30"
                            title="Hapus blok gerakan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-[48px_1fr_1fr_34px] gap-2 text-[11px] font-semibold text-slate-400 px-0.5">
                          <span>Set</span>
                          <span>Repetisi</span>
                          <span>Beban (kg)</span>
                          <span />
                        </div>

                        <div className="space-y-1.5">
                          {w.sets.map((st, sIdx) => (
                            <div
                              key={sIdx}
                              className="grid grid-cols-[48px_1fr_1fr_34px] gap-2 items-center"
                            >
                              <div className="text-center text-xs font-bold text-slate-400 bg-slate-900 border border-slate-800 rounded-lg py-2">
                                #{sIdx + 1}
                              </div>
                              <input
                                type="number"
                                min="1"
                                max="500"
                                value={st.reps}
                                onChange={(e) => handleUpdateSet(wIdx, sIdx, 'reps', e.target.value)}
                                placeholder="Reps"
                                className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                              />
                              <input
                                type="number"
                                min="0"
                                max="1000"
                                step="0.5"
                                value={st.weightKg}
                                onChange={(e) =>
                                  handleUpdateSet(wIdx, sIdx, 'weightKg', e.target.value)
                                }
                                placeholder="kg"
                                className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveSet(wIdx, sIdx)}
                                className="h-8 w-8 flex items-center justify-center rounded-lg bg-slate-900 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-slate-800"
                                title="Hapus set"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAddSet(wIdx)}
                          className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 pt-0.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Set
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* BAGIAN LATIHAN KARDIO */}
              <div className="pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-sky-400" />
                      Latihan Kardio
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Treadmill (Kecepatan &amp; Incline), Sepeda Statis, Lari, Jalan Kaki, atau Custom
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCardioModal(true)}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      Kelola Kardio
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardios((prev) => [...prev, makeDefaultCardioItem()])}
                      className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Kardio
                    </button>
                  </div>
                </div>

                {cardios.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    Belum ada latihan kardio ditambahkan pada sesi ini.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {cardios.map((c, cIdx) => {
                      const inCatalog = cardioTypes.some(
                        (ct) => ct.name.toLowerCase() === (c.typeName || '').toLowerCase()
                      );
                      const estKcal = c.isTreadmill
                        ? calcTreadmillCalories(c, activeProfile)
                        : calcGeneralCardioCalories(c, activeProfile);

                      return (
                        <div
                          key={c.id}
                          className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2.5"
                        >
                          <div className="flex items-end justify-between gap-2">
                            <div className="flex-1">
                              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                                Jenis Kardio
                              </label>
                              <select
                                value={inCatalog ? c.typeName : '__custom__'}
                                onChange={(e) => handleCardioSelectChange(cIdx, e.target.value)}
                                className="w-full bg-slate-900 border border-slate-800 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 outline-none"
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
                              <span className="text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-2 rounded-lg whitespace-nowrap">
                                ~{estKcal} kkal
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setCardios((prev) => prev.filter((_, idx) => idx !== cIdx))
                                }
                                className="p-2 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 border border-rose-500/30"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {!inCatalog && (
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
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
                                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 outline-none"
                              />
                            </div>
                          )}

                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                                Durasi (menit)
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
                                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                              />
                            </div>

                            {c.isTreadmill ? (
                              <>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                                    Speed (km/jam)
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
                                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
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
                                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                                  />
                                </div>
                              </>
                            ) : (
                              <>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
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
                                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-100 outline-none"
                                  />
                                </div>
                                <div className="flex items-end pb-1.5">
                                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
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
                                      className="accent-emerald-500 w-4 h-4"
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

              {/* BANNER KALKULASI KALORI REAL-TIME */}
              <div className="bg-gradient-to-r from-emerald-500/15 to-sky-500/15 border border-emerald-500/30 rounded-xl p-3.5 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-400" />
                    Estimasi Kalori Terbakar Sesi Ini
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Beban: {liveCalories.weightCalories} kkal • Kardio: {liveCalories.cardioCalories}{' '}
                    kkal (BB {activeProfile?.weightKg}kg, Umur {activeProfile?.age}th)
                  </div>
                </div>
                <div className="text-xl font-extrabold text-emerald-400">
                  {liveCalories.totalCalories} kkal
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Catatan Evaluasi Sesi (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Form bench press stabil, sesi berikutnya naik beban 2.5 kg..."
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-slate-100 outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition active:scale-[0.99]"
          >
            {editingId ? 'Perbarui Catatan Sesi' : 'Simpan Catatan Hari Ini'}
          </button>
        </form>
      </div>

      {/* RIWAYAT SESI LATIHAN & ABSENSI */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div>
            <h2 className="text-base font-bold text-white">Riwayat Sesi &amp; Absensi</h2>
            <p className="text-xs text-slate-400">
              {activeProfile?.name} • {filteredSessions.length} catatan
            </p>
          </div>
          <select
            value={historyFilter}
            onChange={(e) => setHistoryFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-200 outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="hadir">Hadir</option>
            <option value="izin">Izin</option>
            <option value="libur">Libur</option>
          </select>
        </div>

        {filteredSessions.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">
            Belum ada riwayat latihan tercatat untuk filter ini.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredSessions.map((s) => {
              const attStyle =
                s.attendance === 'hadir'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : s.attendance === 'izin'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  : 'bg-sky-500/15 text-sky-300 border-sky-500/30';

              return (
                <div
                  key={s.id}
                  className={`bg-slate-950/90 border rounded-xl p-3.5 ${
                    s.readOnly ? 'border-l-4 border-l-amber-500 border-slate-800' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-white">{s.date}</span>
                      <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full border ${attStyle}`}>
                        {s.attendance}
                      </span>
                      {s.readOnly && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35">
                          <Lock className="w-3 h-3" />
                          Read-Only (PT)
                        </span>
                      )}
                      {!s.readOnly && s.source === 'qr_client' && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          Sync dari Client
                        </span>
                      )}
                    </div>

                    {s.attendance === 'hadir' && (
                      <span className="text-xs font-extrabold text-emerald-400">
                        {s.totalCalories || 0} kkal
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 text-xs text-slate-300">
                    {(s.weights || []).map((w, idx) => (
                      <div key={idx}>
                        • <span className="font-semibold text-white">{w.exerciseName}</span>:{' '}
                        {(w.sets || []).map((st) => `${st.reps}×${st.weightKg}kg`).join(', ')}
                      </div>
                    ))}
                    {(s.cardios || []).map((c, idx) => (
                      <div key={idx} className="text-sky-200/90">
                        • Kardio <span className="font-semibold">{c.typeName}</span>: {c.durationMin}{' '}
                        mnt{' '}
                        {c.isTreadmill
                          ? `@ ${c.speedKmh} km/j, Incline ${c.inclinePct}%`
                          : `(MET ${c.met || 6})`}{' '}
                        (~{c.calories} kkal)
                      </div>
                    ))}
                    {s.notes && <p className="text-slate-400 italic pt-1">"{s.notes}"</p>}
                  </div>

                  {s.readOnly ? (
                    <div className="mt-2.5 pt-2 border-t border-slate-800/80 text-[11px] text-amber-300/90 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      Catatan kiriman Coach/PT hanya dapat dilihat di riwayat &amp; grafik (tidak bisa
                      diubah/dihapus).
                    </div>
                  ) : (
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => handleLoadEdit(s)}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickQRSession?.(s.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        QR Sesi Ini
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(s)}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL KELOLA VARIASI GERAKAN BEBAN CUSTOM */}
      {showExerciseModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-white text-base">Kelola Variasi Gerakan</h3>
                <p className="text-xs text-slate-400">
                  Buat, ubah, atau hapus gerakan bebas tanpa batasan bawaan
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowExerciseModal(false);
                  setExForm({ uid: '', name: '', category: '' });
                }}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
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
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
                />
                <input
                  type="text"
                  value={exForm.category}
                  onChange={(e) => setExForm((f) => ({ ...f, category: e.target.value }))}
                  placeholder="Otot (Chest/Legs)"
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950"
                >
                  {exForm.uid ? 'Simpan Perubahan Nama' : '+ Tambah Variasi Gerakan'}
                </button>
                {exForm.uid && (
                  <button
                    type="button"
                    onClick={() => setExForm({ uid: '', name: '', category: '' })}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300"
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
                  className="inline-flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-full text-xs"
                >
                  <span className="font-semibold text-slate-100">{ex.name}</span>
                  <span className="text-slate-500">({ex.category})</span>
                  <button
                    type="button"
                    onClick={() => setExForm({ uid: ex.uid, name: ex.name, category: ex.category })}
                    className="text-slate-400 hover:text-emerald-400 ml-1"
                    title="Edit"
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteExercise(ex.uid)}
                    className="text-slate-400 hover:text-rose-400"
                    title="Hapus"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL KELOLA KARDIO CUSTOM */}
      {showCardioModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-white text-base">Kelola Jenis Kardio</h3>
                <p className="text-xs text-slate-400">Tambah atau ubah jenis kardio custom</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCardioModal(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCardioSubmit} className="space-y-2.5 mb-4">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={cdForm.name}
                  onChange={(e) => setCdForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Misal: Rowing / HIIT"
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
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
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cdForm.isTreadmill}
                  onChange={(e) => setCdForm((f) => ({ ...f, isTreadmill: e.target.checked }))}
                  className="accent-emerald-500 w-4 h-4"
                />
                Gunakan parameter Kecepatan (km/jam) &amp; Incline (%)
              </label>
              <button
                type="submit"
                className="w-full py-2 rounded-xl text-xs font-bold bg-sky-500 text-slate-950"
              >
                {cdForm.uid ? 'Perbarui Jenis Kardio' : '+ Simpan Jenis Kardio'}
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {cardioTypes.map((cd) => (
                <div
                  key={cd.uid}
                  className="inline-flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-full text-xs"
                >
                  <span className="font-semibold text-slate-100">{cd.name}</span>
                  <span className="text-slate-500">
                    ({cd.isTreadmill ? 'Speed+Incline' : `MET ${cd.met}`})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCdForm({
                        uid: cd.uid,
                        name: cd.name,
                        met: String(cd.met || 6.5),
                        isTreadmill: Boolean(cd.isTreadmill)
                      })
                    }
                    className="text-slate-400 hover:text-sky-400 ml-1"
                  >
                    ✎
                  </button>
                  {cardioTypes.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        deleteCardioType(cd.uid).catch((err) => notify(err.message, true))
                      }
                      className="text-slate-400 hover:text-rose-400"
                    >
                      ✕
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
