import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  Camera,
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
import { resizeAvatarFile } from './utils/avatar';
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
    age: '25',
    avatarDataUrl: ''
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

  useEffect(() => {
    if (!profileModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setProfileModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profileModalOpen]);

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
        age: String(prof.age),
        avatarDataUrl: prof.avatarDataUrl || ''
      });
    } else {
      setProfForm({ uid: '', name: '', heightCm: '170', weightKg: '65', age: '25', avatarDataUrl: '' });
    }
    setProfileModalOpen(true);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeAvatarFile(file, 160);
      setProfForm((f) => ({ ...f, avatarDataUrl: dataUrl }));
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleSaveProfileModal = async (e) => {
    e.preventDefault();
    try {
      const saved = await upsertProfile({
        uid: profForm.uid || undefined,
        name: profForm.name,
        heightCm: Number(profForm.heightCm) || 170,
        weightKg: Number(profForm.weightKg) || 65,
        age: Number(profForm.age) || 25,
        avatarDataUrl: profForm.avatarDataUrl || ''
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

  if (!appState) {
    return (
      <div className="min-h-screen bg-chalk-100 dark:bg-carbon-950 flex flex-col items-center justify-center gap-2 text-ink-500 dark:text-zinc-400 text-sm font-semibold">
        <span>Memuat data {APP_CONFIG.appName}...</span>
      </div>
    );
  }

  const isOnboarded = appState.profiles.length > 0;
  const isCoach = IS_COACH_APP;

  const brandBg = isCoach
    ? 'bg-terracotta-600 dark:bg-terracotta-500 text-white'
    : 'bg-emerald-700 dark:bg-emerald-500 text-white dark:text-carbon-950';

  const primaryBtn = isCoach
    ? 'bg-terracotta-600 hover:bg-terracotta-700 dark:bg-terracotta-500 dark:hover:bg-terracotta-400 text-white dark:text-carbon-950'
    : 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-carbon-950';

  const navActiveText = isCoach
    ? 'text-terracotta-600 dark:text-terracotta-400'
    : 'text-emerald-700 dark:text-emerald-400';

  const navActiveBar = isCoach
    ? 'bg-terracotta-600 dark:bg-terracotta-400'
    : 'bg-emerald-700 dark:bg-emerald-400';

  return (
    <>
      {/* TOAST NOTIFICATIONS */}
      <div
        role="status"
        aria-live="polite"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-md space-y-2 pointer-events-none pt-safe"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-xl text-xs font-semibold shadow-lg border bg-white dark:bg-carbon-850 text-ink-900 dark:text-zinc-100 ${
              t.isError
                ? 'border-rose-500/60'
                : isCoach
                ? 'border-terracotta-500/60'
                : 'border-emerald-600/60'
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>

      {!isOnboarded ? (
        <OnboardingScreen notify={notify} theme={theme} onToggleTheme={toggleTheme} />
      ) : (
        <div className="min-h-screen bg-chalk-100 dark:bg-carbon-950 text-ink-900 dark:text-zinc-100 main-bottom-pad transition-colors duration-150">
          {/* STICKY HEADER */}
          <header className="sticky top-0 z-40 bg-white dark:bg-carbon-900 border-b border-chalk-300 dark:border-carbon-700 pt-safe">
            <div className="max-w-2xl mx-auto px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${brandBg}`}
                    aria-hidden="true"
                  >
                    {isCoach ? (
                      <Flame className="w-5 h-5 stroke-[2.25]" />
                    ) : (
                      <Dumbbell className="w-5 h-5 stroke-[2.25]" />
                    )}
                  </div>
                  <div>
                    <h1 className="font-display font-bold uppercase text-xl tracking-wide text-ink-900 dark:text-white leading-none">
                      {APP_CONFIG.appName}
                    </h1>
                    <p className="text-[11px] font-medium text-ink-500 dark:text-zinc-400 leading-tight mt-0.5">
                      {APP_CONFIG.tagline}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {deferredPrompt && (
                    <button
                      type="button"
                      onClick={handleInstallPWA}
                      className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 min-h-[40px] rounded-lg transition-colors ${primaryBtn}`}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Install
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleTheme}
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
              </div>

              {/* BANNER PETUNJUK INSTALL SAFARI iOS */}
              {showIosInstallHint && (
                <div className="bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs text-sky-900 dark:text-sky-200">
                  <span className="flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    Install {APP_CONFIG.appName} di iPhone: tap <b>Share</b> lalu{' '}
                    <b>Add to Home Screen</b>.
                  </span>
                  <button
                    type="button"
                    aria-label="Tutup petunjuk install"
                    onClick={() => setShowIosInstallHint(false)}
                    className="p-1.5 rounded text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* PEMILIH PROFIL AKTIF & METRIK FISIK */}
              <div className="bg-chalk-100 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                  {activeProfile?.avatarDataUrl ? (
                    <img
                      src={activeProfile.avatarDataUrl}
                      alt={activeProfile.name}
                      width="32"
                      height="32"
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-chalk-300 dark:border-carbon-700"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className={`w-8 h-8 rounded-full font-display font-bold text-sm flex items-center justify-center shrink-0 ${brandBg}`}
                    >
                      {(activeProfile?.name?.[0] || 'U').toUpperCase()}
                    </div>
                  )}
                  <select
                    aria-label="Pilih Profil Aktif"
                    value={activeProfile?.uid || ''}
                    disabled={!isCoach && appState.profiles.length <= 1}
                    onChange={(e) => setActiveProfile(e.target.value)}
                    className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-ink-900 dark:text-white flex-1 max-w-[210px] disabled:opacity-80"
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
                      className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-terracotta-100 hover:bg-terracotta-50 dark:bg-terracotta-600/20 dark:hover:bg-terracotta-600/30 text-terracotta-700 dark:text-terracotta-400 border border-terracotta-500/30 shrink-0 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Client
                    </button>
                  )}
                </div>

                {activeProfile && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-ink-700 dark:text-zinc-300">
                    <span className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 px-2 py-0.5 rounded-md">
                      {activeProfile.heightCm} cm
                    </span>
                    <span className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 px-2 py-0.5 rounded-md">
                      {activeProfile.weightKg} kg
                    </span>
                    <span className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 px-2 py-0.5 rounded-md">
                      {activeProfile.age} th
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

          {/* BOTTOM NAVIGATION BAR */}
          <nav
            aria-label="Navigasi Utama"
            className="fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-carbon-900 border-t border-chalk-300 dark:border-carbon-700 pb-safe px-2"
          >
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
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveTab(id)}
                    className={`relative flex flex-col items-center justify-center gap-1 min-h-[52px] pt-2 pb-1.5 text-[11px] font-bold transition-colors ${
                      active
                        ? navActiveText
                        : 'text-ink-500 dark:text-zinc-400 hover:text-ink-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-0 left-1/2 -translate-x-1/2 w-10 h-0.5 rounded-full ${navActiveBar}`}
                      />
                    )}
                    <Icon className="w-5 h-5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* MODAL TAMBAH / EDIT PROFIL */}
          {profileModalOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="profile-modal-title"
              className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
            >
              <div className="w-full max-w-md bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-5 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <h2
                    id="profile-modal-title"
                    className="font-display font-bold uppercase tracking-wide text-xl text-ink-900 dark:text-white"
                  >
                    {profForm.uid ? 'Edit Profil' : isCoach ? 'Tambah Client Baru' : 'Tambah Profil Baru'}
                  </h2>
                  <button
                    type="button"
                    aria-label="Tutup modal profil"
                    onClick={() => setProfileModalOpen(false)}
                    className="w-9 h-9 rounded-lg bg-chalk-100 hover:bg-chalk-200 dark:bg-carbon-800 dark:hover:bg-carbon-700 text-ink-700 dark:text-zinc-300 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <form onSubmit={handleSaveProfileModal} className="space-y-3.5">
                  {/* Upload Foto Profil */}
                  <div className="flex items-center gap-3.5 pb-1">
                    {profForm.avatarDataUrl ? (
                      <img
                        src={profForm.avatarDataUrl}
                        alt="Foto profil"
                        width="56"
                        height="56"
                        className="w-14 h-14 rounded-full object-cover border-2 border-chalk-300 dark:border-carbon-700 shrink-0"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="w-14 h-14 rounded-full bg-chalk-100 dark:bg-carbon-800 border border-chalk-300 dark:border-carbon-700 flex items-center justify-center text-ink-500 dark:text-zinc-400 font-display font-bold text-xl shrink-0"
                      >
                        {(profForm.name?.[0] || 'U').toUpperCase()}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold px-3 min-h-[40px] rounded-lg bg-chalk-100 dark:bg-carbon-800 hover:bg-chalk-200 dark:hover:bg-carbon-700 text-ink-900 dark:text-zinc-100 cursor-pointer border border-chalk-300 dark:border-carbon-700">
                        <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                        {profForm.avatarDataUrl ? 'Ganti Foto' : 'Tambah Foto'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          className="hidden"
                        />
                      </label>
                      {profForm.avatarDataUrl && (
                        <button
                          type="button"
                          onClick={() => setProfForm((f) => ({ ...f, avatarDataUrl: '' }))}
                          className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline px-2 py-2"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="prof-name-input"
                      className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1"
                    >
                      Nama Lengkap
                    </label>
                    <input
                      id="prof-name-input"
                      type="text"
                      required
                      value={profForm.name}
                      onChange={(e) => setProfForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder={isCoach ? 'Masukkan nama client' : 'Masukkan nama lengkap'}
                      className="w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-2.5 text-ink-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor="prof-height-input"
                        className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1"
                      >
                        Tinggi (cm)
                      </label>
                      <input
                        id="prof-height-input"
                        type="number"
                        min="80"
                        max="250"
                        step="0.5"
                        required
                        value={profForm.heightCm}
                        onChange={(e) => setProfForm((f) => ({ ...f, heightCm: e.target.value }))}
                        className="w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-2 text-ink-900 dark:text-zinc-100 font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="prof-weight-input"
                        className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1"
                      >
                        Berat (kg)
                      </label>
                      <input
                        id="prof-weight-input"
                        type="number"
                        min="25"
                        max="300"
                        step="0.1"
                        required
                        value={profForm.weightKg}
                        onChange={(e) => setProfForm((f) => ({ ...f, weightKg: e.target.value }))}
                        className="w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-2 text-ink-900 dark:text-zinc-100 font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="prof-age-input"
                        className="block text-xs font-semibold text-ink-700 dark:text-zinc-300 mb-1"
                      >
                        Umur (thn)
                      </label>
                      <input
                        id="prof-age-input"
                        type="number"
                        min="8"
                        max="100"
                        required
                        value={profForm.age}
                        onChange={(e) => setProfForm((f) => ({ ...f, age: e.target.value }))}
                        className="w-full bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-lg px-3 py-2 text-ink-900 dark:text-zinc-100 font-bold tabular-nums"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className={`w-full min-h-[44px] py-2.5 rounded-xl font-bold text-sm mt-2 transition-colors ${primaryBtn}`}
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
