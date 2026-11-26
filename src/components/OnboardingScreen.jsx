import React, { useRef, useState } from 'react';
import { Dumbbell, ShieldCheck, Upload, User, Users } from 'lucide-react';
import { completeOnboarding, importDatabaseCSV, importDatabaseJSON } from '../db/database';

export default function OnboardingScreen({ onComplete, notify }) {
  const [role, setRole] = useState('client');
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
      await completeOnboarding(role, {
        name: name.trim(),
        heightCm: Number(heightCm) || 170,
        weightKg: Number(weightKg) || 68,
        age: Number(age) || 26
      });
      notify('Selamat datang di FitSync Offline!');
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

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 pt-safe pb-safe bg-slate-950">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Dumbbell className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white">
              FitSync Workout Tracker
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              100% Offline • Bebas Iklan • Dexie IndexedDB
            </span>
          </div>
        </div>

        <h2 className="text-base font-bold text-slate-100 mb-1">Pilih Peran Penggunaan</h2>
        <p className="text-xs text-slate-400 mb-4">
          Seluruh data latihan tersimpan lokal di perangkat Anda tanpa memerlukan internet.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          <button
            type="button"
            onClick={() => setRole('client')}
            className={`text-left p-4 rounded-xl border-2 transition ${
              role === 'client'
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-sm text-white mb-1">
              <User className="w-4 h-4 text-emerald-400" />
              Pribadi / Client
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Catat latihan mandiri, pantau grafik progres, &amp; terima riwayat Read-Only dari PT.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setRole('coach')}
            className={`text-left p-4 rounded-xl border-2 transition ${
              role === 'coach'
                ? 'border-amber-500 bg-amber-500/10'
                : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-sm text-white mb-1">
              <Users className="w-4 h-4 text-amber-400" />
              Coach / PT
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Kelola banyak profil Client, kirim QR Read-Only, &amp; terima QR latihan mandiri Client.
            </p>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              {role === 'coach' ? 'Nama Profil Client Pertama' : 'Nama Profil Anda'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={role === 'coach' ? 'Contoh: Andi Pratama' : 'Contoh: Budi Santoso'}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-slate-100 outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Tinggi (cm)</label>
              <input
                type="number"
                min="80"
                max="250"
                step="0.5"
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-slate-100 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Berat (kg)</label>
              <input
                type="number"
                min="25"
                max="300"
                step="0.1"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-slate-100 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">Umur (thn)</label>
              <input
                type="number"
                min="8"
                max="100"
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-slate-100 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition active:scale-[0.99]"
          >
            {submitting ? 'Menyiapkan Database...' : 'Mulai Gunakan Aplikasi'}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-slate-800 text-center">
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
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 px-3.5 py-2 rounded-lg transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Pulihkan dari File Cadangan (JSON / CSV)
          </button>
        </div>
      </div>
    </div>
  );
}
