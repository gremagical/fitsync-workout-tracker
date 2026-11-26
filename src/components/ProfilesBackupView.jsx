import React, { useRef } from 'react';
import {
  Database,
  Download,
  Edit3,
  Plus,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
  Users
} from 'lucide-react';
import {
  deleteProfile,
  exportDatabaseCSV,
  exportDatabaseJSON,
  importDatabaseCSV,
  importDatabaseJSON,
  resetEntireDatabase,
  setActiveProfile,
  switchAppRole
} from '../db/database';
import { saveOrShareTextFile } from '../utils/fileExport';
import { todayLocalISO } from './WorkoutView';

export default function ProfilesBackupView({
  appRole,
  profiles,
  activeProfile,
  allSessions,
  onOpenProfileModal,
  notify
}) {
  const jsonInputRef = useRef(null);
  const csvInputRef = useRef(null);

  const isCoach = appRole === 'coach';

  const handleRoleSwitch = async (nextRole) => {
    await switchAppRole(nextRole);
    notify(
      nextRole === 'coach'
        ? 'Beralih ke Mode Coach / PT (Multi-Client)'
        : 'Beralih ke Mode Pengguna Pribadi / Client'
    );
  };

  const handleExportJSON = async () => {
    try {
      const content = await exportDatabaseJSON();
      await saveOrShareTextFile(
        `FitSync_Backup_${todayLocalISO()}.json`,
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
      await saveOrShareTextFile(
        `FitSync_Backup_${todayLocalISO()}.csv`,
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
        'Hapus seluruh profil dan riwayat latihan dari penyimpanan lokal perangkat ini? Pastikan Anda sudah melakukan Export JSON/CSV bila diperlukan.'
      )
    ) {
      return;
    }
    await resetEntireDatabase();
    notify('Seluruh database lokal telah direset.');
  };

  return (
    <div className="space-y-4">
      {/* PENGATURAN PERAN MULTI-ROLE */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" />
          <div>
            <h2 className="text-base font-bold text-white">Mode Peran Aplikasi</h2>
            <p className="text-xs text-slate-400">
              Pilih peran sebagai Coach / PT atau Pengguna Pribadi / Client
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => handleRoleSwitch('client')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition ${
              !isCoach ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Pribadi / Client
          </button>
          <button
            type="button"
            onClick={() => handleRoleSwitch('coach')}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition ${
              isCoach ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            Coach / PT (Multi-Client)
          </button>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          {isCoach
            ? 'Mode Coach / PT aktif: Anda dapat mengelola banyak profil Client sekaligus, mengirim QR sesi Read-Only ke Client, dan menerima QR latihan mandiri Client.'
            : 'Mode Client aktif: Catat latihan pribadi Anda, kirim QR laporan ke PT, dan lihat riwayat/grafik Read-Only kiriman PT.'}
        </p>
      </div>

      {/* DAFTAR PROFIL PENGGUNA / CLIENT */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-white">
              {isCoach ? `Daftar Profil Client (${profiles.length})` : 'Profil Pengguna'}
            </h2>
            <p className="text-xs text-slate-400">
              Tinggi, Berat Badan, &amp; Umur digunakan untuk kalkulasi kalori
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenProfileModal(null)}
            className="inline-flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950"
          >
            <Plus className="w-3.5 h-3.5" />
            {isCoach ? 'Tambah Client' : 'Tambah Profil'}
          </button>
        </div>

        <div className="space-y-2.5">
          {profiles.map((p) => {
            const isCurrent = activeProfile?.uid === p.uid;
            const sessionCount = (allSessions || []).filter((s) => s.profileUid === p.uid).length;
            return (
              <div
                key={p.uid}
                className={`bg-slate-950/90 border rounded-xl p-3.5 flex items-center justify-between gap-3 flex-wrap ${
                  isCurrent ? 'border-emerald-500/70' : 'border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{p.name}</span>
                    {isCurrent && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        Aktif
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    TB: {p.heightCm} cm • BB: {p.weightKg} kg • Umur: {p.age} thn • ({sessionCount}{' '}
                    sesi)
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => setActiveProfile(p.uid)}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Pilih
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenProfileModal(p)}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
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
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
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

      {/* DATABASE DEXIE.JS & BACKUP JSON / CSV */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-400" />
          <div>
            <h2 className="text-base font-bold text-white">Database Lokal Dexie.js &amp; Backup</h2>
            <p className="text-xs text-slate-400">
              Penyimpanan IndexedDB 100% Offline • Export &amp; Import ke JSON atau CSV
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportJSON}
            className="py-2.5 px-3 rounded-xl font-bold text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="py-2.5 px-3 rounded-xl font-bold text-xs bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center justify-center gap-1.5"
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
            className="py-2.5 px-3 rounded-xl font-semibold text-xs bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 flex items-center justify-center gap-1.5"
          >
            <Upload className="w-4 h-4 text-emerald-400" />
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
            className="py-2.5 px-3 rounded-xl font-semibold text-xs bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 flex items-center justify-center gap-1.5"
          >
            <Upload className="w-4 h-4 text-sky-400" />
            Import CSV
          </button>
        </div>

        <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs text-slate-400">Kosongkan seluruh penyimpanan perangkat?</span>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30"
          >
            Reset Semua Data
          </button>
        </div>
      </div>

      {/* INFO INSTALL SAFARI iOS & ANDROID APK */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-2">
        <div className="flex items-center gap-2 text-slate-100 font-bold text-sm">
          <Smartphone className="w-4 h-4 text-sky-400" />
          Instalasi PWA Safari iOS &amp; Android Offline
        </div>
        <ul className="text-xs text-slate-400 space-y-1.5 list-disc pl-4 leading-relaxed">
          <li>
            <b className="text-slate-200">iPhone / iPad (Safari iOS):</b> Ketuk ikon{' '}
            <b>Share (Bagikan)</b> di bilah bawah Safari, lalu pilih{' '}
            <b>&quot;Add to Home Screen / Tambah ke Layar Utama&quot;</b>. Aplikasi berjalan penuh
            tanpa internet dengan ikon layar utama penuh.
          </li>
          <li>
            <b className="text-slate-200">Android (APK / PWA):</b> Proyek ini telah dikonfigurasi
            dengan <b>Capacitor Android</b> untuk di-build langsung menjadi file <code>.apk</code>{' '}
            maupun di-install langsung dari browser Chrome.
          </li>
        </ul>
      </div>
    </div>
  );
}
