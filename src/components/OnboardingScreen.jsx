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

  const brandBg = IS_COACH_APP
    ? 'bg-terracotta-600 dark:bg-terracotta-500 text-white'
    : 'bg-emerald-700 dark:bg-emerald-500 text-white dark:text-carbon-950';

  const primaryBtn = IS_COACH_APP
    ? 'bg-terracotta-600 hover:bg-terracotta-700 dark:bg-terracotta-500 dark:hover:bg-terracotta-400 text-white dark:text-carbon-950'
    : 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-carbon-950';

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-8 pt-safe pb-safe bg-chalk-100 dark:bg-carbon-950 transition-colors duration-150">
      <div className="w-full max-w-md bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-6 sm:p-7 shadow-sm">
        {/* Header + Theme Toggle */}
        <div className="flex items-start justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${brandBg}`}
            >
              {IS_COACH_APP ? (
                <Flame className="w-5 h-5 stroke-[2.25]" />
              ) : (
                <Dumbbell className="w-5 h-5 stroke-[2.25]" />
              )}
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-ink-900 dark:text-white leading-none">
                {APP_CONFIG.appName}
              </h1>
              <p className="text-xs font-medium text-ink-500 dark:text-zinc-400 mt-1">
                {APP_CONFIG.tagline}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            className="w-10 h-10 rounded-lg bg-chalk-100 hover:bg-chalk-200 dark:bg-carbon-800 dark:hover:bg-carbon-700 text-ink-700 dark:text-zinc-200 border border-chalk-300 dark:border-carbon-700 flex items-center justify-center transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-ink-700" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="mb-5">
          <h2 className="text-base font-bold text-ink-900 dark:text-white">
            {IS_COACH_APP ? 'Mulai Kelola Client Anda' : 'Siapkan Profil Latihan Anda'}
          </h2>
          <p className="text-xs text-ink-500 dark:text-zinc-400 mt-1 leading-relaxed">
            {IS_COACH_APP
              ? 'Masukkan data Client pertama untuk mulai mencatat sesi latihan, progres beban, dan sinkronisasi QR.'
              : 'Masukkan data fisik Anda untuk kalkulasi kalori yang akurat dan mulai catat progres latihan gym Anda.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="onboard-name"
              className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1.5"
            >
              {IS_COACH_APP ? 'Nama Client Pertama' : 'Nama Lengkap Anda'}
            </label>
            <input
              id="onboard-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={IS_COACH_APP ? 'Masukkan nama client' : 'Masukkan nama lengkap'}
              className="w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl px-3.5 py-2.5 text-ink-900 dark:text-zinc-100 placeholder:text-ink-500/70 dark:placeholder:text-zinc-500 transition-colors"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="onboard-height"
                className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1.5"
              >
                Tinggi (cm)
              </label>
              <input
                id="onboard-height"
                type="number"
                min="80"
                max="250"
                step="0.5"
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl px-3 py-2.5 text-ink-900 dark:text-zinc-100 font-bold tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="onboard-weight"
                className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1.5"
              >
                Berat (kg)
              </label>
              <input
                id="onboard-weight"
                type="number"
                min="25"
                max="300"
                step="0.1"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl px-3 py-2.5 text-ink-900 dark:text-zinc-100 font-bold tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="onboard-age"
                className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1.5"
              >
                Umur (thn)
              </label>
              <input
                id="onboard-age"
                type="number"
                min="8"
                max="100"
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl px-3 py-2.5 text-ink-900 dark:text-zinc-100 font-bold tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full min-h-[48px] py-3 rounded-xl font-bold text-sm transition-colors active:scale-[0.99] disabled:opacity-50 ${primaryBtn}`}
          >
            {submitting ? 'Menyiapkan Profil...' : 'Simpan & Mulai Latihan'}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-chalk-200 dark:border-carbon-800 text-center">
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
            className="inline-flex items-center gap-2 text-xs font-semibold text-ink-700 dark:text-zinc-300 hover:text-ink-900 dark:hover:text-white bg-chalk-100 dark:bg-carbon-800 hover:bg-chalk-200 dark:hover:bg-carbon-700 border border-chalk-300 dark:border-carbon-700 px-4 min-h-[44px] rounded-xl transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Pulihkan dari File Cadangan (JSON / CSV)
          </button>
        </div>
      </div>
    </main>
  );
}
