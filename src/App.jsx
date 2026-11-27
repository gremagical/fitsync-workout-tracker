import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  Download,
  Dumbbell,
  Flame,
  Moon,
  Plus,
  QrCode,
  Share,
  Sun,
  Users,
  X
} from 'lucide-react';
import {
  db,
  ensurePersistentStorage,
  setActiveProfile,
  upsertProfile
} from './db/database';
import { APP_CONFIG, APP_ROLE, IS_COACH_APP } from './config/appFlavor';
import { applyTheme, getInitialTheme } from './utils/theme';
import OnboardingScreen from './components/OnboardingScreen';
import WorkoutView from './components/WorkoutView';
import ProgressView from './components/ProgressView';
import QRSyncView from './components/QRSyncView';
import ProfilesBackupView from './components/ProfilesBackupView';

export default function App() {
  const [activeTab, setActiveTab] = useState('workout'); // 'workout' | 'progress' | 'qr' | 'profiles'
  const [toasts, setToasts] = useState([]);
  const [preselectedQRSessionId, setPreselectedQRSessionId] = useState(null);
  const [theme, setTheme] = useState(() => getInitialTheme());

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
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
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
      meta: meta || { role: APP_ROLE, activeProfileUid: null },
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
      <div className="min-h-screen bg-zinc-100 dark:bg-obsidian-950 flex items-center justify-center text-zinc-500 dark:text-zinc-400 text-sm font-semibold">
        Memuat {APP_CONFIG.appName}...
      </div>
    );
  }

  const isOnboarded = appState.profiles.length > 0;
  const isCoach = IS_COACH_APP;

  const navActiveClass = isCoach
    ? 'text-orange-600 dark:text-orange-400 bg-orange-500/12'
    : 'text-lime-700 dark:text-lime-400 bg-lime-500/12';

  return (
    <>
      {/* TOAST NOTIFICATIONS */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-md space-y-2 pointer-events-none pt-safe">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl text-xs font-bold shadow-xl border-l-4 bg-white dark:bg-obsidian-800 text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 ${
              t.isError
                ? 'border-l-rose-500'
                : isCoach
                ? 'border-l-orange-500'
                : 'border-l-lime-500'
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>

      {!isOnboarded ? (
        <OnboardingScreen notify={notify} theme={theme} onToggleTheme={toggleTheme} />
      ) : (
        <div className="min-h-screen gym-bg bg-zinc-100 dark:bg-obsidian-950 text-zinc-900 dark:text-zinc-100 main-bottom-pad transition-colors">
          {/* STICKY HEADER */}
          <header className="sticky top-0 z-40 bg-white/90 dark:bg-obsidian-950/90 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800/90 pt-safe">
            <div className="max-w-2xl mx-auto px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isCoach
                        ? 'bg-gradient-to-br from-orange-500 to-amber-500 text-zinc-950 shadow-md shadow-orange-500/20'
                        : 'bg-gradient-to-br from-lime-400 to-emerald-500 text-zinc-950 shadow-md shadow-lime-500/20'
                    }`}
                  >
                    {isCoach ? (
                      <Flame className="w-5 h-5 stroke-[2.5]" />
                    ) : (
                      <Dumbbell className="w-5 h-5 stroke-[2.5]" />
                    )}
                  </div>
                  <div>
                    <div className="font-black uppercase text-sm sm:text-base tracking-tight text-zinc-900 dark:text-white leading-tight">
                      {APP_CONFIG.appName}
                    </div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {APP_CONFIG.tagline}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {deferredPrompt && (
                    <button
                      type="button"
                      onClick={handleInstallPWA}
                      className={`inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1.5 rounded-lg text-zinc-950 ${
                        isCoach ? 'bg-orange-500 hover:bg-orange-400' : 'bg-lime-400 hover:bg-lime-300'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Install
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="Ganti Tema Light/Dark"
                    className="p-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-obsidian-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 transition"
                  >
                    {theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4 text-zinc-700" />
                    )}
                  </button>
                </div>
              </div>

              {/* BANNER PETUNJUK INSTALL SAFARI iOS */}
              {showIosInstallHint && (
                <div className="bg-sky-500/10 border border-sky-500/30 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-sky-700 dark:text-sky-200">
                  <span className="flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 shrink-0 text-sky-500 dark:text-sky-400" />
                    Install {APP_CONFIG.appName} di iPhone: tap <b>Share</b> lalu{' '}
                    <b>Add to Home Screen</b>.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowIosInstallHint(false)}
                    className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* PEMILIH PROFIL AKTIF & METRIK FISIK */}
              <div className="bg-zinc-50 dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-2 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                  <div
                    className={`w-7 h-7 rounded-full font-black text-xs flex items-center justify-center shrink-0 text-zinc-950 ${
                      isCoach
                        ? 'bg-gradient-to-br from-orange-400 to-amber-500'
                        : 'bg-gradient-to-br from-lime-400 to-emerald-500'
                    }`}
                  >
                    {(activeProfile?.name?.[0] || 'U').toUpperCase()}
                  </div>
                  <select
                    aria-label="Pilih Profil"
                    value={activeProfile?.uid || ''}
                    disabled={!isCoach && appState.profiles.length <= 1}
                    onChange={(e) => setActiveProfile(e.target.value)}
                    className="bg-white dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1 text-xs font-bold text-zinc-900 dark:text-white flex-1 max-w-[210px] outline-none disabled:opacity-90"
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
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 text-orange-600 dark:text-orange-400 border border-orange-500/30 shrink-0 transition"
                    >
                      <Plus className="w-3 h-3" />
                      Client
                    </button>
                  )}
                </div>

                {activeProfile && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums text-zinc-600 dark:text-zinc-300">
                    <span className="bg-white dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 px-2 py-0.5 rounded-md">
                      {activeProfile.heightCm}cm
                    </span>
                    <span className="bg-white dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 px-2 py-0.5 rounded-md">
                      {activeProfile.weightKg}kg
                    </span>
                    <span className="bg-white dark:bg-obsidian-950 border border-zinc-200 dark:border-zinc-800 px-2 py-0.5 rounded-md">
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
                appRole={APP_ROLE}
                activeProfile={activeProfile}
                sessions={activeProfileSessions}
                preselectedSessionId={preselectedQRSessionId}
                clearPreselectedSession={() => setPreselectedQRSessionId(null)}
                notify={notify}
              />
            )}

            {activeTab === 'profiles' && (
              <ProfilesBackupView
                appRole={APP_ROLE}
                profiles={appState.profiles}
                activeProfile={activeProfile}
                allSessions={appState.allSessions}
                onOpenProfileModal={openProfileModal}
                notify={notify}
                theme={theme}
                onSetTheme={setTheme}
              />
            )}
          </main>

          {/* BOTTOM NAVIGATION BAR (DENGAN SAFE AREA iOS) */}
          <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-obsidian-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-safe pt-1.5 px-2">
            <div className="max-w-2xl mx-auto grid grid-cols-4 gap-1">
              {[
                { id: 'workout', label: 'Latihan', Icon: Dumbbell },
                { id: 'progress', label: 'Grafik', Icon: BarChart3 },
                { id: 'qr', label: 'QR Sync', Icon: QrCode },
                { id: 'profiles', label: isCoach ? 'Clients' : 'Profil', Icon: Users }
              ].map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-extrabold transition ${
                      active
                        ? navActiveClass
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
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
            <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-white dark:bg-obsidian-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-extrabold text-zinc-900 dark:text-white text-base uppercase tracking-tight">
                    {profForm.uid ? 'Edit Profil' : isCoach ? 'Tambah Client Baru' : 'Tambah Profil Baru'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="p-1.5 rounded-lg bg-zinc-100 dark:bg-obsidian-800 text-zinc-600 dark:text-zinc-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveProfileModal} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-500 dark:text-zinc-400 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={profForm.name}
                      onChange={(e) => setProfForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder={isCoach ? 'Nama Client' : 'Nama Pengguna'}
                      className="w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-zinc-900 dark:text-zinc-100 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-zinc-500 dark:text-zinc-400 mb-1">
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
                        className="w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 font-bold tabular-nums outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-zinc-500 dark:text-zinc-400 mb-1">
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
                        className="w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 font-bold tabular-nums outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-zinc-500 dark:text-zinc-400 mb-1">
                        Umur (thn)
                      </label>
                      <input
                        type="number"
                        min="8"
                        max="100"
                        required
                        value={profForm.age}
                        onChange={(e) => setProfForm((f) => ({ ...f, age: e.target.value }))}
                        className="w-full bg-zinc-50 dark:bg-obsidian-950 border border-zinc-300 dark:border-zinc-800 rounded-xl px-3 py-2 text-zinc-900 dark:text-zinc-100 font-bold tabular-nums outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className={`w-full py-2.5 rounded-xl font-black uppercase tracking-wide text-xs text-zinc-950 mt-2 ${
                      isCoach
                        ? 'bg-orange-500 hover:bg-orange-400'
                        : 'bg-lime-400 hover:bg-lime-300'
                    }`}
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
