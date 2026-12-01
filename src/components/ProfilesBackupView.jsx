import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Database,
  Download,
  Edit3,
  Moon,
  Palette,
  Plus,
  Scale,
  Sun,
  Trash2,
  Upload,
  UserCheck
} from 'lucide-react';
import {
  deleteProfile,
  exportDatabaseCSV,
  exportDatabaseJSON,
  importDatabaseCSV,
  importDatabaseJSON,
  resetEntireDatabase,
  setActiveProfile,
  upsertProfile
} from '../db/database';
import { resizeAvatarFile } from '../utils/avatar';
import { IS_COACH_APP } from '../config/appFlavor';
import { saveOrShareTextFile } from '../utils/fileExport';
import { todayLocalISO } from './WorkoutView';

export default function ProfilesBackupView({
  profiles,
  activeProfile,
  allSessions,
  onOpenProfileModal,
  notify,
  theme,
  onSetTheme
}) {
  const jsonInputRef = useRef(null);
  const csvInputRef = useRef(null);
  const [quickWeight, setQuickWeight] = useState('');

  const isCoach = IS_COACH_APP;

  const handleQuickWeightUpdate = async (prof) => {
    const val = Number(quickWeight);
    if (!val || val < 20 || val > 350) {
      notify('Masukkan berat badan yang valid (20 sampai 350 kg).', true);
      return;
    }
    try {
      await upsertProfile({ ...prof, weightKg: val });
      setQuickWeight('');
      notify(`Berat badan ${prof.name} diperbarui menjadi ${val} kg.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleQuickAvatarChange = async (prof, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeAvatarFile(file, 160);
      await upsertProfile({ ...prof, avatarDataUrl: dataUrl });
      notify(`Foto profil ${prof.name} diperbarui.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExportJSON = async () => {
    try {
      const content = await exportDatabaseJSON();
      const prefix = isCoach ? 'FitSync_PT' : 'FitSync_Client';
      await saveOrShareTextFile(
        `${prefix}_Backup_${todayLocalISO()}.json`,
        content,
        'application/json'
      );
      notify('Cadangan JSON berhasil diekspor.');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExportCSV = async () => {
    try {
      const content = await exportDatabaseCSV();
      const prefix = isCoach ? 'FitSync_PT' : 'FitSync_Client';
      await saveOrShareTextFile(
        `${prefix}_Backup_${todayLocalISO()}.csv`,
        content,
        'text/csv;charset=utf-8;'
      );
      notify('Cadangan CSV berhasil diekspor.');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleImportJSON = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      await importDatabaseJSON(raw);
      notify('Database berhasil dipulihkan dari file JSON.');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleImportCSV = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const count = await importDatabaseCSV(raw);
      notify(`Berhasil mengimpor ${count} sesi dari file CSV.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleReset = async () => {
    if (
      !window.confirm(
        'Hapus seluruh profil dan riwayat latihan dari perangkat ini? Pastikan Anda sudah melakukan Export JSON/CSV bila diperlukan.'
      )
    ) {
      return;
    }
    await resetEntireDatabase();
    notify('Seluruh data berhasil direset.');
  };

  const primaryBtn = isCoach
    ? 'bg-terracotta-600 hover:bg-terracotta-700 dark:bg-terracotta-500 dark:hover:bg-terracotta-400 text-white dark:text-carbon-950'
    : 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-carbon-950';

  const brandBg = isCoach
    ? 'bg-terracotta-600 dark:bg-terracotta-500 text-white'
    : 'bg-emerald-700 dark:bg-emerald-500 text-white dark:text-carbon-950';

  const accentText = isCoach
    ? 'text-terracotta-600 dark:text-terracotta-400'
    : 'text-emerald-700 dark:text-emerald-400';

  return (
    <div className="space-y-5">
      {/* TEMA TAMPILAN LIGHT / DARK */}
      <section className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Palette className={`w-4 h-4 ${accentText}`} aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink-900 dark:text-white leading-tight">
              Tema Tampilan
            </h2>
            <p className="text-xs text-ink-500 dark:text-zinc-400">
              Pilih tampilan Dark (Iron Carbon) atau Light (Studio Chalk)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-chalk-100 dark:bg-carbon-950 p-1 rounded-xl border border-chalk-300 dark:border-carbon-700">
          <button
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={() => onSetTheme('dark')}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              theme === 'dark'
                ? primaryBtn
                : 'text-ink-500 dark:text-zinc-400 hover:text-ink-900 dark:hover:text-white'
            }`}
          >
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            Dark Mode
          </button>
          <button
            type="button"
            aria-pressed={theme === 'light'}
            onClick={() => onSetTheme('light')}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              theme === 'light'
                ? primaryBtn
                : 'text-ink-500 dark:text-zinc-400 hover:text-ink-900 dark:hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            Light Mode
          </button>
        </div>
      </section>

      {/* DAFTAR PROFIL PENGGUNA / CLIENT */}
      <section className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink-900 dark:text-white leading-tight">
              {isCoach ? `Daftar Client (${profiles.length})` : 'Profil Pengguna'}
            </h2>
            <p className="text-xs text-ink-500 dark:text-zinc-400">
              Tinggi, berat badan, dan umur digunakan untuk kalkulasi kalori
            </p>
          </div>
          {isCoach && (
            <button
              type="button"
              onClick={() => onOpenProfileModal(null)}
              className={`inline-flex items-center gap-1 text-xs font-bold px-3 min-h-[40px] rounded-xl transition-colors ${primaryBtn}`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Client
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {profiles.map((p) => {
            const isCurrent = activeProfile?.uid === p.uid;
            const sessionCount = (allSessions || []).filter((s) => s.profileUid === p.uid).length;
            return (
              <div
                key={p.uid}
                className={`bg-chalk-50 dark:bg-carbon-950 border rounded-xl p-3.5 flex items-center justify-between gap-3 flex-wrap ${
                  isCurrent
                    ? isCoach
                      ? 'border-terracotta-500/70'
                      : 'border-emerald-600/70'
                    : 'border-chalk-300 dark:border-carbon-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  <label className="relative cursor-pointer shrink-0" title="Ubah foto profil">
                    {p.avatarDataUrl ? (
                      <img
                        src={p.avatarDataUrl}
                        alt={p.name}
                        width="44"
                        height="44"
                        className="w-11 h-11 rounded-full object-cover border-2 border-chalk-300 dark:border-carbon-700"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className={`w-11 h-11 rounded-full font-display font-bold text-lg flex items-center justify-center ${brandBg}`}
                      >
                        {(p.name?.[0] || 'U').toUpperCase()}
                      </div>
                    )}
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-ink-900 dark:bg-white text-white dark:text-ink-900 flex items-center justify-center border border-white dark:border-carbon-900"
                    >
                      <Camera className="w-2.5 h-2.5" />
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      aria-label={`Ubah foto profil ${p.name}`}
                      onChange={(e) => handleQuickAvatarChange(p, e)}
                      className="hidden"
                    />
                  </label>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-ink-900 dark:text-white">
                        {p.name}
                      </span>
                      {isCurrent && (
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${
                            isCoach
                              ? 'bg-terracotta-100 dark:bg-terracotta-500/15 text-terracotta-700 dark:text-terracotta-400 border-terracotta-500/30'
                              : 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          Aktif
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-ink-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                      TB {p.heightCm} cm, BB <b>{p.weightKg} kg</b>, {p.age} th ({sessionCount} sesi)
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => setActiveProfile(p.uid)}
                      className="inline-flex items-center gap-1 text-xs font-bold px-3 min-h-[36px] rounded-lg bg-white dark:bg-carbon-850 hover:bg-chalk-200 dark:hover:bg-carbon-800 text-ink-900 dark:text-zinc-100 border border-chalk-300 dark:border-carbon-700"
                    >
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Pilih
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenProfileModal(p)}
                    className="inline-flex items-center gap-1 text-xs font-bold px-3 min-h-[36px] rounded-lg bg-white dark:bg-carbon-850 hover:bg-chalk-200 dark:hover:bg-carbon-800 text-ink-900 dark:text-zinc-100 border border-chalk-300 dark:border-carbon-700"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Hapus profil ${p.name}`}
                      onClick={async () => {
                        if (window.confirm(`Hapus profil ${p.name} beserta seluruh sesi latihannya?`)) {
                          try {
                            await deleteProfile(p.uid);
                            notify('Profil dihapus.');
                          } catch (err) {
                            notify(err.message, true);
                          }
                        }
                      }}
                      className="w-9 h-9 flex items-center justify-center rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* QUICK UPDATE BB PROFIL AKTIF */}
        {activeProfile && (
          <div className="pt-3 border-t border-chalk-200 dark:border-carbon-800 flex items-center justify-between gap-2 flex-wrap">
            <label
              htmlFor="quick-weight-input"
              className="flex items-center gap-1.5 text-xs font-bold text-ink-700 dark:text-zinc-300"
            >
              <Scale className={`w-4 h-4 ${accentText}`} aria-hidden="true" />
              Update BB Cepat ({activeProfile.name})
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="quick-weight-input"
                type="number"
                min="20"
                max="350"
                step="0.1"
                value={quickWeight}
                onChange={(e) => setQuickWeight(e.target.value)}
                placeholder={`${activeProfile.weightKg} kg`}
                className="w-24 bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums text-ink-900 dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={() => handleQuickWeightUpdate(activeProfile)}
                className={`inline-flex items-center gap-1 text-xs font-bold px-3 min-h-[38px] rounded-lg transition-colors ${primaryBtn}`}
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Simpan BB
              </button>
            </div>
          </div>
        )}
      </section>

      {/* BACKUP & RESTORE DATA */}
      <section className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <Database className={`w-4 h-4 ${accentText}`} aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink-900 dark:text-white leading-tight">
              Cadangan &amp; Pemulihan Data
            </h2>
            <p className="text-xs text-ink-500 dark:text-zinc-400">
              Export dan Import data latihan ke format JSON atau CSV
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJSON}
            className={`min-h-[44px] py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${primaryBtn}`}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="min-h-[44px] py-2.5 px-3 rounded-xl font-bold text-xs bg-sky-700 hover:bg-sky-800 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-carbon-950 flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJSON}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="min-h-[44px] py-2.5 px-3 rounded-xl font-bold text-xs bg-chalk-100 dark:bg-carbon-800 hover:bg-chalk-200 dark:hover:bg-carbon-700 text-ink-900 dark:text-zinc-100 border border-chalk-300 dark:border-carbon-700 flex items-center justify-center gap-1.5 transition-colors"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Import JSON
          </button>

          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCSV}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="min-h-[44px] py-2.5 px-3 rounded-xl font-bold text-xs bg-chalk-100 dark:bg-carbon-800 hover:bg-chalk-200 dark:hover:bg-carbon-700 text-ink-900 dark:text-zinc-100 border border-chalk-300 dark:border-carbon-700 flex items-center justify-center gap-1.5 transition-colors"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Import CSV
          </button>
        </div>

        <div className="pt-3 border-t border-chalk-200 dark:border-carbon-800 flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-ink-500 dark:text-zinc-400">
            Kosongkan seluruh data di perangkat ini?
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-bold px-3 min-h-[38px] rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30"
          >
            Reset Semua Data
          </button>
        </div>
      </section>
    </div>
  );
}
