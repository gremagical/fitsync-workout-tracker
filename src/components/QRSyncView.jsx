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
  const [subTab, setSubTab] = useState('generate'); // 'generate' | 'scan'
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

  // Pilih otomatis sesi terbaru atau sesi dari klik cepat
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

  // Bersihkan stream kamera saat pindah tab atau unmount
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
            subtitle: `${activeProfile.name} • ${chosen.length} Sesi Latihan`,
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
      notify(`Sinkronisasi berhasil: ${result.total} sesi untuk ${result.targetProfile.name}!`);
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
          // Prioritaskan kamera belakang di iOS Safari & Android
          await scanner.start({ facingMode: 'environment' }, config, onScanSuccess, () => {});
        } catch {
          // Fallback ke daftar kamera pertama (misal webcam laptop atau HP tertentu)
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

  return (
    <div className="space-y-4">
      {/* SUB-TAB PILIHAN KIRIM ATAU TERIMA */}
      <div className="grid grid-cols-2 gap-1.5 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
        <button
          type="button"
          onClick={async () => {
            await stopLiveCamera();
            setSubTab('generate');
          }}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition ${
            subTab === 'generate'
              ? 'bg-emerald-500 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Buat QR Code (Kirim)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('scan')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition ${
            subTab === 'scan'
              ? 'bg-sky-500 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Scan / Galeri QR (Terima)
        </button>
      </div>

      {subTab === 'generate' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div
              className={`p-2.5 rounded-xl border ${
                isCoach
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                  : 'bg-sky-500/15 border-sky-500/30 text-sky-300'
              }`}
            >
              {isCoach ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                {isCoach
                  ? 'Skenario A: Kirim QR dari PT ke Client (Read-Only)'
                  : 'Skenario B: Kirim QR Mandiri dari Client ke PT'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                {isCoach
                  ? 'QR otomatis diberi penanda Read-Only. Saat Client memindai, riwayat & grafik tampil di HP Client tanpa bisa diubah atau dihapus.'
                  : 'Saat Anda latihan mandiri, kirim QR ini ke Coach/PT agar rekap profil Anda di HP PT ter-update dengan Akses Penuh.'}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-300">
                Pilih Sesi Latihan ({selectedIds.length} dipilih — maks ~5 per QR)
              </label>
              <button
                type="button"
                onClick={() => setSelectedIds(sortedSessions.slice(0, 3).map((s) => s.id))}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                Pilih 3 Terbaru
              </button>
            </div>

            {sortedSessions.length === 0 ? (
              <p className="text-xs text-slate-500 py-5 text-center bg-slate-950 rounded-xl border border-slate-800">
                Belum ada catatan sesi pada profil <b>{activeProfile?.name}</b>.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-800/80 bg-slate-950 border border-slate-800 rounded-xl">
                {sortedSessions.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-slate-900/60"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(s.id)}
                      onChange={() => toggleSessionCheck(s.id)}
                      className="w-4 h-4 accent-emerald-500 rounded"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-100">
                        {s.date} • {s.attendance.toUpperCase()} ({s.totalCalories || 0} kkal)
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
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
            className="w-full py-3 rounded-xl font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 flex items-center justify-center gap-2 transition"
          >
            <QrCode className="w-4 h-4" />
            Generate QR Code Lokal Sekarang
          </button>

          {qrGenerated && (
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col items-center gap-3">
              <canvas ref={qrCanvasRef} className="max-w-full h-auto rounded-xl shadow-lg" />
              <p className="text-xs text-slate-400 text-center max-w-sm">
                Arahkan kamera HP penerima ke layar ini, atau bagikan/simpan gambar QR untuk dikirim
                lewat WhatsApp.
              </p>
              <button
                type="button"
                onClick={handleShareOrDownloadQR}
                className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center gap-2 border border-slate-700"
              >
                <Share2 className="w-4 h-4 text-emerald-400" />
                <Download className="w-4 h-4 text-sky-400" />
                Bagikan ke WhatsApp / Simpan Gambar QR
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-white">Scan atau Unggah Screenshot QR</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Mendukung akses kamera langsung maupun pilih gambar screenshot QR dari Galeri /
              WhatsApp di iOS &amp; Android.
            </p>
          </div>

          {/* TOMBOL DUA METODE SCAN: KAMERA LANGSUNG & GALERI HP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startLiveCamera}
                className="py-3 px-4 rounded-xl font-bold text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                Scan Kamera HP Langsung
              </button>
            ) : (
              <button
                type="button"
                onClick={stopLiveCamera}
                className="py-3 px-4 rounded-xl font-bold text-xs bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 flex items-center justify-center gap-2"
              >
                <VideoOff className="w-4 h-4" />
                Matikan Kamera
              </button>
            )}

            {/* Input file TANPA atribut capture agar iOS Safari & Android membuka Galeri Foto / WhatsApp */}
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
              className="py-3 px-4 rounded-xl font-bold text-xs bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center justify-center gap-2"
            >
              <ImageIcon className="w-4 h-4" />
              {scanningFile ? 'Membaca Gambar QR...' : 'Unggah Screenshot QR Galeri'}
            </button>
          </div>

          {/* VIEWPORT KAMERA HTML5-QRCODE */}
          {cameraActive && (
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
              <div id="fitsync-qr-reader" className="w-full max-w-sm mx-auto aspect-square bg-black" />
              <p className="text-center text-[11px] text-slate-400 mt-2">
                Posisikan kotak QR FitSync di tengah bingkai kamera.
              </p>
            </div>
          )}

          {/* HASIL SINKRONISASI */}
          {syncResult && (
            <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Sinkronisasi Offline Berhasil!
              </div>
              <div className="text-xs text-slate-200 space-y-1">
                <div>
                  Profil Tujuan: <b className="text-white">{syncResult.targetProfile.name}</b>
                </div>
                <div>
                  Data Sesi: <b>{syncResult.total} sesi</b> ({syncResult.added} baru,{' '}
                  {syncResult.updated} diperbarui)
                </div>
                <div>
                  Mode Hak Akses:{' '}
                  {syncResult.enforceReadOnly ? (
                    <span className="text-amber-300 font-bold">
                      🔒 Read-Only (Kiriman PT — Hanya Lihat Riwayat &amp; Grafik)
                    </span>
                  ) : (
                    <span className="text-emerald-300 font-bold">
                      🔓 Akses Penuh (Dapat Diedit &amp; Direkap PT)
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
