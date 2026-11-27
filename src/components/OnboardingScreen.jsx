import React, { useRef, useState } from 'react';
import { Dumbbell, Flame, Moon, Sun, Upload } from 'lucide-react';
import { completeOnboarding, importDatabaseCSV, importDatabaseJSON } from '../db/database';
import { APP_CONFIG, APP_ROLE, IS_COACH_APP } from '../config/appFlavor';

export default function OnboardingScreen({ onComplete, notify, theme, onToggleTheme }) {
  const [name, setName] = useState('');
  const [heightCm, setHeightCm] = useState('170');
  const [weightKg, setWeightKg] = useState('68');
  const [age, setAge] = useState('26');
  const [submitting, setSubmitting] = useState(false);
  const fileRestoreRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      notify('Nama profil wajib diisi.', true);
      return;
    }
    setSubmitting(true);
    try {
      await completeOnboarding(APP_ROLE, {
        name: name.trim(),
        heightCm: Number(heightCm) || 170,
        weightKg: Number(weightKg) || 68,
        age: Number(age) || 26
      });
      notify(`Selamat datang di ${APP_CONFIG.appName}!`);
      onComplete?.();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.csv')) {
        const count = await importDatabaseCSV(text);
        notify(`Berhasil memulihkan ${count} sesi dari cadangan CSV!`);
      } else {
        await importDatabaseJSON(text);
        notify('Database berhasil dipulihkan dari cadangan JSON!');
      }
      onComplete?.();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const accentBadge = IS_COACH_APP
    ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30'
    : 'bg-lime-500/15 text-lime-700 dark:text-lime-400 border-lime-500/30';

  const accentIconBg = IS_COACH_APP
    ? 'bg-gradient-to-br from-orange-500 to-amber-500 text-zinc-950 shadow-lg shadow-orange-500/25'
    : 'bg-gradient-to-br from-lime-400 to-emerald-500 text-zinc-950 shadow-lg shadow-lime-500/25';

  const accentBtn = IS_COACH_APP
    ? 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-zinc-950 shadow-lg shadow-orange-500/25'
    : 'bg-gradient-to-r from-lime-400 to-emerald-400 hover:from-lime-300 hover:to-emerald-300 text-zinc-950 shadow-lg shadow-lime-500/25';

  const accentFocus = IS_COACH_APP
    ? 'focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20'
    : 'focus:border-lime-500 focus:ring-2 focus:ring-lime-500/20';

  return (
    <div className="min-h-screen gym-bg flex items-center justify-center px-4 py-8 pt-safe pb-safe bg-zinc-100 dark:bg-obsidian-950 transition-colors">
      <div className="w-full max-w-md bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-7 shadow-2xl shadow-zinc-900/10 dark:shadow-black/60 relative overflow-hidden">
        {/* Top athletic accent bar */}
        <div
          className={`absolute top-0 left-0 right-0 h-1.5 ${
            IS_COACH_APP
              ? 'bg-gradient-to-r from-orange-500 via-amber-400 to-orange-600'
              : 'bg-gradient-to-r from-lime-400 via-emerald-400 to-lime-500'
          }`}
        />

        {/* Header + Theme Toggle */}
        <div className="flex items-start justify-between gap-3 mb-6 pt-1">
          <div className="flex items-center gap-3.5">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${accentIconBg}`}>
              {IS_COACH_APP ? <Flame className="w-6 h-6 stroke-[2.5]" /> : <Dumbbell className="w-6 h-6 stroke-[2.5]" />}
            </div>
            <div>
              <h1 className="text-xl font-black uppercase tracking-tight text-zinc-900 dark:text-white leading-none">
                {APP_CONFIG.appName}
              </h1>
              <span
                className={`inline-flex items-center mt-1.5 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${accentBadge}`}
              >
                {APP_CONFIG.tagline}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Ganti Tema Light/Dark"
            className="p-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-obsidian-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 transition"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-700" />}
          </button>
        </div>

        <div className="mb-5">
          <h2 className="text-base font-extrabold text-zinc-900 dark:text-white tracking-tight">
            {IS_COACH_APP ? 'Mulai Kelola Client Anda' : 'Siapkan Profil Latihan Anda'}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
            {IS_COACH_APP
              ? 'Masukkan data Client pertama untuk mulai mencatat sesi latihan, progres beban, dan sinkronisasi QR.'
              : 'Masukkan data fisik Anda untuk kalkulasi kalori yang akurat dan mulai catat progres latihan gym Anda.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
              {IS_COACH_APP ? 'Nama Client Pertama' : 'Nama Lengkap Anda'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={IS_COACH_APP ? 'Contoh: Andi Pratama' : 'Contoh: Budi Santoso'}
              className={`w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-300 dark:border-zinc-800 rounded-xl px-4 py-3 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 outline-none transition ${accentFocus}`}
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                Tinggi (cm)
              </label>
              <input
                type="number"
                min="80"
                max="250"
                step="0.5"
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className={`w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-900 dark:text-zinc-100 font-bold tabular-nums outline-none transition ${accentFocus}`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                Berat (kg)
              </label>
              <input
                type="number"
                min="25"
                max="300"
                step="0.1"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className={`w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-900 dark:text-zinc-100 font-bold tabular-nums outline-none transition ${accentFocus}`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                Umur (thn)
              </label>
              <input
                type="number"
                min="8"
                max="100"
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className={`w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-900 dark:text-zinc-100 font-bold tabular-nums outline-none transition ${accentFocus}`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-3.5 rounded-xl font-black uppercase tracking-wide text-sm transition active:scale-[0.98] ${accentBtn}`}
          >
            {submitting ? 'Menyiapkan...' : 'Mulai Latihan'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-zinc-200 dark:border-zinc-800 text-center">
          <input
            ref={fileRestoreRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            onChange={handleRestoreBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRestoreRef.current?.click()}
            className="inline-flex items-center gap-2 text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white bg-zinc-100 dark:bg-obsidian-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-4 py-2.5 rounded-xl transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Pulihkan dari File Cadangan (JSON / CSV)
          </button>
        </div>
      </div>
    </div>
  );
}
