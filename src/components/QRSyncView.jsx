import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Lock,
  QrCode,
  Share2,
  Unlock,
  VideoOff
} from 'lucide-react';
import {
  applyDecodedSyncPayload,
  decodeSyncPayload,
  encodeSyncPayload,
  renderSyncQRCardToCanvas,
  scanQRFromGalleryFile
} from '../utils/qrSync';
import { saveOrShareCanvasPNG } from '../utils/fileExport';
import { todayLocalISO } from './WorkoutView';

export default function QRSyncView({
  appRole,
  activeProfile,
  sessions,
  preselectedSessionId,
  clearPreselectedSession,
  notify
}) {
  const [subTab, setSubTab] = useState('generate');
  const [selectedIds, setSelectedIds] = useState([]);
  const [qrGenerated, setQrGenerated] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [scanningFile, setScanningFile] = useState(false);
  const [syncResult, setSyncResult] = useState(null);

  const qrCanvasRef = useRef(null);
  const galleryInputRef = useRef(null);
  const html5QrRef = useRef(null);

  const sortedSessions = [...(sessions || [])].sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || (b.id || 0) - (a.id || 0)
  );

  useEffect(() => {
    if (preselectedSessionId) {
      setSubTab('generate');
      setSelectedIds([preselectedSessionId]);
      const target = sortedSessions.find((s) => s.id === preselectedSessionId);
      if (target && activeProfile) {
        setTimeout(() => {
          triggerGenerateQR([preselectedSessionId]);
          clearPreselectedSession?.();
        }, 60);
      }
      return;
    }
    if (sortedSessions.length > 0) {
      setSelectedIds([sortedSessions[0].id]);
    } else {
      setSelectedIds([]);
    }
    setQrGenerated(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProfile?.uid, preselectedSessionId, sessions?.length]);

  useEffect(() => {
    return () => {
      stopLiveCamera();
    };
  }, []);

  const toggleSessionCheck = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const triggerGenerateQR = async (overrideIds = null) => {
    try {
      const idsToUse = overrideIds || selectedIds;
      const chosen = sortedSessions.filter((s) => idsToUse.includes(s.id));
      const payload = encodeSyncPayload({
        senderRole: appRole,
        profile: activeProfile,
        sessions: chosen
      });

      setQrGenerated(true);
      setTimeout(async () => {
        if (qrCanvasRef.current) {
          await renderSyncQRCardToCanvas(qrCanvasRef.current, payload, {
            subtitle: `${activeProfile.name} | ${chosen.length} Sesi Latihan`,
            readOnly: appRole === 'coach'
          });
        }
      }, 20);

      notify(`QR Code berhasil dibuat (${chosen.length} sesi).`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleShareOrDownloadQR = async () => {
    if (!qrCanvasRef.current) return;
    try {
      const safeName = (activeProfile?.name || 'FitSync').replace(/\s+/g, '_');
      await saveOrShareCanvasPNG(
        qrCanvasRef.current,
        `FitSync_QR_${safeName}_${todayLocalISO()}.png`,
        `QR Latihan FitSync - ${activeProfile?.name || ''}`
      );
    } catch (err) {
      notify(err.message, true);
    }
  };

  const processIncomingQRString = async (rawText) => {
    try {
      const decoded = decodeSyncPayload(rawText);
      const result = await applyDecodedSyncPayload(decoded);
      setSyncResult(result);
      notify(`Sinkronisasi berhasil: ${result.total} sesi untuk ${result.targetProfile.name}.`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const startLiveCamera = async () => {
    await stopLiveCamera();
    setSyncResult(null);
    setCameraActive(true);

    setTimeout(async () => {
      try {
        const scanner = new Html5Qrcode('fitsync-qr-reader');
        html5QrRef.current = scanner;

        const config = {
          fps: 12,
          qrbox: { width: 230, height: 230 },
          aspectRatio: 1.0
        };

        const onScanSuccess = async (decodedText) => {
          await stopLiveCamera();
          await processIncomingQRString(decodedText);
        };

        try {
          await scanner.start({ facingMode: 'environment' }, config, onScanSuccess, () => {});
        } catch {
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras || cameras.length === 0) {
            throw new Error('Kamera tidak ditemukan pada perangkat ini.');
          }
          await scanner.start(cameras[0].id, config, onScanSuccess, () => {});
        }
      } catch (err) {
        setCameraActive(false);
        html5QrRef.current = null;
        notify(
          err?.message ||
            'Akses kamera ditolak atau tidak tersedia. Gunakan tombol Unggah Gambar QR dari Galeri.',
          true
        );
      }
    }, 80);
  };

  const stopLiveCamera = async () => {
    const scanner = html5QrRef.current;
    html5QrRef.current = null;
    if (scanner) {
      try {
        if (scanner.isScanning) {
          await scanner.stop();
        }
        scanner.clear();
      } catch {
        // Abaikan bila sudah berhenti
      }
    }
    setCameraActive(false);
  };

  const handleGalleryUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    await stopLiveCamera();
    setScanningFile(true);
    setSyncResult(null);
    try {
      const rawText = await scanQRFromGalleryFile(file);
      await processIncomingQRString(rawText);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setScanningFile(false);
    }
  };

  const isCoach = appRole === 'coach';

  const primaryBtn = isCoach
    ? 'bg-terracotta-600 hover:bg-terracotta-700 dark:bg-terracotta-500 dark:hover:bg-terracotta-400 text-white dark:text-carbon-950'
    : 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-carbon-950';

  const accentText = isCoach
    ? 'text-terracotta-600 dark:text-terracotta-400'
    : 'text-emerald-700 dark:text-emerald-400';

  return (
    <div className="space-y-5">
      {/* SUB-TAB KIRIM / TERIMA */}
      <div className="grid grid-cols-2 gap-1 bg-white dark:bg-carbon-900 p-1.5 rounded-xl border border-chalk-300 dark:border-carbon-700">
        <button
          type="button"
          aria-pressed={subTab === 'generate'}
          onClick={async () => {
            await stopLiveCamera();
            setSubTab('generate');
          }}
          className={`min-h-[42px] px-3 rounded-lg text-xs font-bold transition-colors ${
            subTab === 'generate'
              ? primaryBtn
              : 'text-ink-500 dark:text-zinc-400 hover:text-ink-900 dark:hover:text-zinc-100'
          }`}
        >
          Buat QR Code (Kirim)
        </button>
        <button
          type="button"
          aria-pressed={subTab === 'scan'}
          onClick={() => setSubTab('scan')}
          className={`min-h-[42px] px-3 rounded-lg text-xs font-bold transition-colors ${
            subTab === 'scan'
              ? primaryBtn
              : 'text-ink-500 dark:text-zinc-400 hover:text-ink-900 dark:hover:text-zinc-100'
          }`}
        >
          Scan / Galeri QR (Terima)
        </button>
      </div>

      {subTab === 'generate' ? (
        <section className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div
              aria-hidden="true"
              className={`p-2.5 rounded-xl border shrink-0 ${
                isCoach
                  ? 'bg-amber-100 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
                  : 'bg-sky-100 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/30 text-sky-800 dark:text-sky-300'
              }`}
            >
              {isCoach ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink-900 dark:text-white leading-tight">
                {isCoach ? 'Kirim QR PT ke Client (Read-Only)' : 'Kirim QR Mandiri ke PT'}
              </h2>
              <p className="text-xs text-ink-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                {isCoach
                  ? 'QR otomatis diberi penanda Read-Only. Saat Client memindai, riwayat dan grafik tampil di HP Client tanpa bisa diubah atau dihapus.'
                  : 'Saat Anda latihan mandiri, kirim QR ini ke Coach/PT agar rekap profil Anda di HP PT ter-update dengan Akses Penuh.'}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-ink-700 dark:text-zinc-300">
                Pilih Sesi Latihan ({selectedIds.length} dipilih, maks 5 per QR)
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds(sortedSessions.slice(0, 3).map((s) => s.id))}
                className={`text-xs font-bold hover:underline ${accentText}`}
              >
                Pilih 3 Terbaru
              </button>
            </div>

            {sortedSessions.length === 0 ? (
              <p className="text-xs text-ink-500 dark:text-zinc-400 py-6 text-center bg-chalk-50 dark:bg-carbon-950 rounded-xl border border-chalk-200 dark:border-carbon-800">
                Belum ada catatan sesi pada profil <b>{activeProfile?.name}</b>. Catat sesi di tab Latihan terlebih dahulu.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto divide-y divide-chalk-200 dark:divide-carbon-800 bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl">
                {sortedSessions.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-chalk-100 dark:hover:bg-carbon-900"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(s.id)}
                      onChange={() => toggleSessionCheck(s.id)}
                      className="w-4 h-4 accent-emerald-600 rounded"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-ink-900 dark:text-zinc-100 tabular-nums">
                        {s.date} ({s.attendance.toUpperCase()}, {s.totalCalories || 0} kkal)
                      </div>
                      <div className="text-[11px] text-ink-500 dark:text-zinc-400 truncate">
                        {(s.weights || []).length} gerakan beban, {(s.cardios || []).length} kardio
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => triggerGenerateQR()}
            disabled={sortedSessions.length === 0}
            className={`w-full min-h-[48px] py-3 rounded-xl font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2 transition-colors ${primaryBtn}`}
          >
            <QrCode className="w-4 h-4" aria-hidden="true" />
            Buat QR Code Lokal
          </button>

          {qrGenerated && (
            <div className="bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl p-4 flex flex-col items-center gap-3">
              <canvas ref={qrCanvasRef} className="max-w-full h-auto rounded-lg shadow-md" />
              <p className="text-xs text-ink-500 dark:text-zinc-400 text-center max-w-sm">
                Arahkan kamera HP penerima ke layar ini, atau bagikan gambar QR lewat WhatsApp.
              </p>
              <button
                type="button"
                onClick={handleShareOrDownloadQR}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs bg-white dark:bg-carbon-850 hover:bg-chalk-100 dark:hover:bg-carbon-800 text-ink-900 dark:text-white flex items-center justify-center gap-2 border border-chalk-300 dark:border-carbon-700 transition-colors"
              >
                <Share2 className={`w-4 h-4 ${accentText}`} aria-hidden="true" />
                <Download className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Bagikan / Simpan Gambar QR
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="bg-white dark:bg-carbon-900 border border-chalk-300 dark:border-carbon-700 rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-ink-900 dark:text-white leading-tight">
              Scan atau Unggah Screenshot QR
            </h2>
            <p className="text-xs text-ink-500 dark:text-zinc-400 mt-0.5">
              Pindai langsung dengan kamera atau pilih gambar QR dari Galeri / WhatsApp.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startLiveCamera}
                className={`min-h-[46px] py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-colors ${primaryBtn}`}
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                Scan Kamera Langsung
              </button>
            ) : (
              <button
                type="button"
                onClick={stopLiveCamera}
                className="min-h-[46px] py-3 px-4 rounded-xl font-bold text-xs bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40 flex items-center justify-center gap-2"
              >
                <VideoOff className="w-4 h-4" aria-hidden="true" />
                Matikan Kamera
              </button>
            )}

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleGalleryUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={scanningFile}
              onClick={() => galleryInputRef.current?.click()}
              className="min-h-[46px] py-3 px-4 rounded-xl font-bold text-xs bg-chalk-100 hover:bg-chalk-200 dark:bg-carbon-800 dark:hover:bg-carbon-700 text-ink-900 dark:text-zinc-100 border border-chalk-300 dark:border-carbon-700 flex items-center justify-center gap-2 transition-colors"
            >
              <ImageIcon className="w-4 h-4" aria-hidden="true" />
              {scanningFile ? 'Membaca Gambar QR...' : 'Unggah QR dari Galeri'}
            </button>
          </div>

          {cameraActive && (
            <div className="bg-chalk-50 dark:bg-carbon-950 border border-chalk-300 dark:border-carbon-700 rounded-xl p-3">
              <div id="fitsync-qr-reader" className="w-full max-w-sm mx-auto aspect-square bg-black" />
              <p className="text-center text-xs text-ink-500 dark:text-zinc-400 mt-2">
                Posisikan kotak QR FitSync di tengah bingkai kamera.
              </p>
            </div>
          )}

          {syncResult && (
            <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/35 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-400 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Sinkronisasi Offline Berhasil
              </div>
              <div className="text-xs text-ink-700 dark:text-zinc-200 space-y-1">
                <div>
                  Profil Tujuan: <b className="text-ink-900 dark:text-white">{syncResult.targetProfile.name}</b>
                </div>
                <div>
                  Data Sesi: <b>{syncResult.total} sesi</b> ({syncResult.added} baru,{' '}
                  {syncResult.updated} diperbarui)
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>Mode Hak Akses:</span>
                  {syncResult.enforceReadOnly ? (
                    <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-bold">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      Read-Only (Kiriman PT, hanya lihat riwayat dan grafik)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 font-bold">
                      <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                      Akses Penuh (Dapat diedit dan direkap PT)
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
