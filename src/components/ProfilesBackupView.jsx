import React, { useRef } from 'react';
import {
  Database,
  Download,
  Edit3,
  Moon,
  Palette,
  Plus,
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
  setActiveProfile
} from '../db/database';
import { APP_CONFIG, IS_COACH_APP } from '../config/appFlavor';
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

  const isCoach = IS_COACH_APP;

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
      notify('Database berhasil dipulihkan dari file JSON!');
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
      notify(`Berhasil mengimpor ${count} sesi dari file CSV!`);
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

  const primaryBtnClass = isCoach
    ? 'bg-orange-500 hover:bg-orange-400 text-zinc-950'
    : 'bg-lime-400 hover:bg-lime-300 text-zinc-950';

  return (
    <div className="space-y-4">
      {/* TEMA TAMPILAN LIGHT / DARK */}
      <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
        <div className="flex items-center gap-2">
          <Palette className={`w-4 h-4 ${isCoach ? 'text-orange-500' : 'text-lime-500'}`} />
          <div>
            <h2 className="text-base font-extrabold text-zinc-900 dark:text-white tracking-tight">
              Tema Tampilan
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Pilih tampilan Dark (Iron Carbon) atau Light (Studio Chalk)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-zinc-100 dark:bg-obsidian-950 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => onSetTheme('dark')}
            className={`py-2 px-3 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              theme === 'dark'
                ? primaryBtnClass
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark Mode
          </button>
          <button
            type="button"
            onClick={() => onSetTheme('light')}
            className={`py-2 px-3 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
              theme === 'light'
                ? primaryBtnClass
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Light Mode
          </button>
        </div>
      </div>

      {/* DAFTAR PROFIL PENGGUNA / CLIENT */}
      <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-base font-extrabold text-zinc-900 dark:text-white tracking-tight">
              {isCoach ? `Daftar Profil Client (${profiles.length})` : 'Profil Pengguna'}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Tinggi, Berat Badan, &amp; Umur digunakan untuk kalkulasi kalori
            </p>
          </div>
          {isCoach && (
            <button
              type="button"
              onClick={() => onOpenProfileModal(null)}
              className={`inline-flex items-center gap-1 text-xs font-extrabold px-3 py-2 rounded-xl transition ${primaryBtnClass}`}
            >
              <Plus className="w-3.5 h-3.5" />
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
                className={`bg-zinc-50 dark:bg-obsidian-950/90 border rounded-xl p-3.5 flex items-center justify-between gap-3 flex-wrap ${
                  isCurrent
                    ? isCoach
                      ? 'border-orange-500/70'
                      : 'border-lime-500/70'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-zinc-900 dark:text-white">
                      {p.name}
                    </span>
                    {isCurrent && (
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                          isCoach
                            ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30'
                            : 'bg-lime-500/15 text-lime-700 dark:text-lime-400 border-lime-500/30'
                        }`}
                      >
                        Aktif
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                    TB: {p.heightCm} cm • BB: {p.weightKg} kg • Umur: {p.age} thn • ({sessionCount}{' '}
                    sesi)
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => setActiveProfile(p.uid)}
                      className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-zinc-200 dark:bg-obsidian-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Pilih
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenProfileModal(p)}
                    className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-zinc-200 dark:bg-obsidian-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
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
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* BACKUP & RESTORE DATA */}
      <div className="bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-sm">
        <div className="flex items-center gap-2">
          <Database className={`w-4 h-4 ${isCoach ? 'text-orange-500' : 'text-lime-500'}`} />
          <div>
            <h2 className="text-base font-extrabold text-zinc-900 dark:text-white tracking-tight">
              Cadangan &amp; Pemulihan Data
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Export &amp; Import data latihan ke format JSON atau CSV
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJSON}
            className={`py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition ${primaryBtnClass}`}
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="py-2.5 px-3 rounded-xl font-extrabold text-xs bg-sky-500 hover:bg-sky-400 text-zinc-950 flex items-center justify-center gap-1.5 transition"
          >
            <Download className="w-4 h-4" />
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
            className="py-2.5 px-3 rounded-xl font-bold text-xs bg-zinc-100 dark:bg-obsidian-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center gap-1.5 transition"
          >
            <Upload className="w-4 h-4" />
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
            className="py-2.5 px-3 rounded-xl font-bold text-xs bg-zinc-100 dark:bg-obsidian-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center gap-1.5 transition"
          >
            <Upload className="w-4 h-4" />
            Import CSV
          </button>
        </div>

        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Kosongkan seluruh data di perangkat ini?
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/30"
          >
            Reset Semua Data
          </button>
        </div>
      </div>
    </div>
  );
}
