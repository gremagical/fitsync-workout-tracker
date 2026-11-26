import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  Download,
  Dumbbell,
  Plus,
  QrCode,
  Share,
  ShieldCheck,
  Users,
  X
} from 'lucide-react';
import {
  db,
  ensurePersistentStorage,
  setActiveProfile,
  upsertProfile
} from './db/database';
import OnboardingScreen from './components/OnboardingScreen';
import WorkoutView from './components/WorkoutView';
import ProgressView from './components/ProgressView';
import QRSyncView from './components/QRSyncView';
import ProfilesBackupView from './components/ProfilesBackupView';

export default function App() {
  const [activeTab, setActiveTab] = useState('workout'); // 'workout' | 'progress' | 'qr' | 'profiles'
  const [toasts, setToasts] = useState([]);
  const [preselectedQRSessionId, setPreselectedQRSessionId] = useState(null);

  // Modal Tambah/Edit Profil
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profForm, setProfForm] = useState({
    uid: '',
    name: '',
    heightCm: '170',
    weightKg: '65',
    age: '25'
  });

  // PWA Install Prompts (Chrome/Android & Safari iOS Helper)
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosInstallHint, setShowIosInstallHint] = useState(false);

  const notify = (msg, isError = false) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, isError }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  useEffect(() => {
    ensurePersistentStorage();

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    // Deteksi Safari iOS yang belum di-install ke Home Screen
    const ua = window.navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator.standalone === true;
    if (isIOS && !isStandalone) {
      setShowIosInstallHint(true);
    }

    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  // Live Reactive Queries dari Dexie.js (IndexedDB)
  const appState = useLiveQuery(async () => {
    const [meta, profiles, exercises, cardioTypes, allSessions] = await Promise.all([
      db.settings.get('app_meta'),
      db.profiles.toArray(),
      db.exercises.toArray(),
      db.cardioTypes.toArray(),
      db.sessions.toArray()
    ]);
    return {
      meta: meta || { role: null, activeProfileUid: null },
      profiles,
      exercises,
      cardioTypes,
      allSessions
    };
  }, []);

  const activeProfile = useMemo(() => {
    if (!appState?.profiles?.length) return null;
    return (
      appState.profiles.find((p) => p.uid === appState.meta?.activeProfileUid) ||
      appState.profiles[0]
    );
  }, [appState]);

  const activeProfileSessions = useMemo(() => {
    if (!activeProfile || !appState?.allSessions) return [];
    return appState.allSessions.filter((s) => s.profileUid === activeProfile.uid);
  }, [appState, activeProfile]);

  const openProfileModal = (prof = null) => {
    if (prof) {
      setProfForm({
        uid: prof.uid,
        name: prof.name,
        heightCm: String(prof.heightCm),
        weightKg: String(prof.weightKg),
        age: String(prof.age)
      });
    } else {
      setProfForm({ uid: '', name: '', heightCm: '170', weightKg: '65', age: '25' });
    }
    setProfileModalOpen(true);
  };

  const handleSaveProfileModal = async (e) => {
    e.preventDefault();
    try {
      const saved = await upsertProfile({
        uid: profForm.uid || undefined,
        name: profForm.name,
        heightCm: Number(profForm.heightCm) || 170,
        weightKg: Number(profForm.weightKg) || 65,
        age: Number(profForm.age) || 25
      });
      await setActiveProfile(saved.uid);
      setProfileModalOpen(false);
      notify(`Profil ${saved.name} berhasil disimpan.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleInstallPWA = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  // Loading state awal pembacaan IndexedDB
  if (!appState) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Memuat database lokal FitSync...
      </div>
    );
  }

  const isOnboarded = Boolean(appState.meta?.role) && appState.profiles.length > 0;
  const isCoach = appState.meta?.role === 'coach';

  return (
    <>
      {/* TOAST NOTIFICATIONS */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-md space-y-2 pointer-events-none pt-safe">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl text-xs font-semibold shadow-xl border-l-4 bg-slate-800 text-slate-100 ${
              t.isError ? 'border-l-rose-500' : 'border-l-emerald-500'
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>

      {!isOnboarded ? (
        <OnboardingScreen notify={notify} />
      ) : (
        <div className="min-h-screen bg-slate-950 text-slate-100 main-bottom-pad">
          {/* STICKY HEADER */}
          <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/90 pt-safe">
            <div className="max-w-2xl mx-auto px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={`${import.meta.env.BASE_URL}icons/apple-touch-icon.png`}
                    alt="FitSync"
                    className="w-9 h-9 rounded-xl border border-slate-800"
                  />
                  <div>
                    <div className="font-extrabold text-sm sm:text-base tracking-tight text-white leading-tight">
                      FitSync Tracker
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                      <ShieldCheck className="w-3 h-3" />
                      100% Offline • Tanpa Iklan
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {deferredPrompt && (
                    <button
                      type="button"
                      onClick={handleInstallPWA}
                      className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Install
                    </button>
                  )}
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                      isCoach
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                        : 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                    }`}
                  >
                    {isCoach ? 'Coach / PT' : 'Client'}
                  </span>
                </div>
              </div>

              {/* BANNER PETUNJUK INSTALL SAFARI iOS */}
              {showIosInstallHint && (
                <div className="bg-sky-500/10 border border-sky-500/30 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-sky-200">
                  <span className="flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 shrink-0 text-sky-400" />
                    Install PWA Offline di iPhone: tap <b>Share</b> lalu{' '}
                    <b>Add to Home Screen</b>.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowIosInstallHint(false)}
                    className="text-slate-400 hover:text-white p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* PEMILIH PROFIL AKTIF & METRIK FISIK */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-sky-500 text-slate-950 font-extrabold text-xs flex items-center justify-center shrink-0">
                    {(activeProfile?.name?.[0] || 'U').toUpperCase()}
                  </div>
                  <select
                    aria-label="Pilih Profil"
                    value={activeProfile?.uid || ''}
                    disabled={!isCoach && appState.profiles.length <= 1}
                    onChange={(e) => setActiveProfile(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs font-bold text-white flex-1 max-w-[210px] outline-none disabled:opacity-90"
                  >
                    {appState.profiles.map((p) => (
                      <option key={p.uid} value={p.uid}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  {isCoach && (
                    <button
                      type="button"
                      onClick={() => openProfileModal(null)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      Client
                    </button>
                  )}
                </div>

                {activeProfile && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                    <span className="bg-slate-950 border border-slate-800 px-2 py-0.5 rounded-md">
                      {activeProfile.heightCm}cm
                    </span>
                    <span className="bg-slate-950 border border-slate-800 px-2 py-0.5 rounded-md">
                      {activeProfile.weightKg}kg
                    </span>
                    <span className="bg-slate-950 border border-slate-800 px-2 py-0.5 rounded-md">
                      {activeProfile.age}th
                    </span>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* KONTEN UTAMA */}
          <main className="max-w-2xl mx-auto px-4 pt-4">
            {activeTab === 'workout' && (
              <WorkoutView
                activeProfile={activeProfile}
                exercises={appState.exercises}
                cardioTypes={appState.cardioTypes}
                sessions={activeProfileSessions}
                notify={notify}
                onQuickQRSession={(sessionId) => {
                  setPreselectedQRSessionId(sessionId);
                  setActiveTab('qr');
                }}
              />
            )}

            {activeTab === 'progress' && (
              <ProgressView
                activeProfile={activeProfile}
                sessions={activeProfileSessions}
                exercises={appState.exercises}
              />
            )}

            {activeTab === 'qr' && (
              <QRSyncView
                appRole={appState.meta?.role}
                activeProfile={activeProfile}
                sessions={activeProfileSessions}
                preselectedSessionId={preselectedQRSessionId}
                clearPreselectedSession={() => setPreselectedQRSessionId(null)}
                notify={notify}
              />
            )}

            {activeTab === 'profiles' && (
              <ProfilesBackupView
                appRole={appState.meta?.role}
                profiles={appState.profiles}
                activeProfile={activeProfile}
                allSessions={appState.allSessions}
                onOpenProfileModal={openProfileModal}
                notify={notify}
              />
            )}
          </main>

          {/* BOTTOM NAVIGATION BAR (DENGAN SAFE AREA iOS) */}
          <nav className="fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 pb-safe pt-1.5 px-2">
            <div className="max-w-2xl mx-auto grid grid-cols-4 gap-1">
              {[
                { id: 'workout', label: 'Latihan', Icon: Dumbbell },
                { id: 'progress', label: 'Grafik', Icon: BarChart3 },
                { id: 'qr', label: 'QR Sync', Icon: QrCode },
                { id: 'profiles', label: 'Profil & Data', Icon: Users }
              ].map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-bold transition ${
                      active
                        ? 'text-emerald-400 bg-emerald-500/10'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* MODAL TAMBAH / EDIT PROFIL */}
          {profileModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-white text-base">
                    {profForm.uid ? 'Edit Profil' : 'Tambah Profil Baru'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveProfileModal} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={profForm.name}
                      onChange={(e) => setProfForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="Nama Client / Pengguna"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-slate-100 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">
                        Tinggi (cm)
                      </label>
                      <input
                        type="number"
                        min="80"
                        max="250"
                        step="0.5"
                        required
                        value={profForm.heightCm}
                        onChange={(e) => setProfForm((f) => ({ ...f, heightCm: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">
                        Berat (kg)
                      </label>
                      <input
                        type="number"
                        min="25"
                        max="300"
                        step="0.1"
                        required
                        value={profForm.weightKg}
                        onChange={(e) => setProfForm((f) => ({ ...f, weightKg: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1">
                        Umur (thn)
                      </label>
                      <input
                        type="number"
                        min="8"
                        max="100"
                        required
                        value={profForm.age}
                        onChange={(e) => setProfForm((f) => ({ ...f, age: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl font-bold text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 mt-2"
                  >
                    Simpan Profil
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
