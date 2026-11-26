import QRCode from 'qrcode';
import { Html5Qrcode } from 'html5-qrcode';
import jsQR from 'jsqr';
import {
  db,
  getAppMeta,
  makeUid,
  saveWorkoutSession,
   setActiveProfile,
  upsertProfile
} from '../db/database';

const PREFIX = 'FS1|';
const ATT_TO_CODE = { hadir: 'H', izin: 'I', libur: 'L' };
const CODE_TO_ATT = { H: 'hadir', I: 'izin', L: 'libur' };

function b64UrlEncodeUtf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlDecodeUtf8(b64) {
  let norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  while (norm.length % 4) norm += '=';
  const bin = atob(norm);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Mengubah sesi latihan menjadi teks ringkas lokal tanpa internet/Bluetooth.
 * - Skenario A (PT -> Client): senderRole = 'coach', roFlag = 1 (Read-Only di HP Client)
 * - Skenario B (Client -> PT): senderRole = 'client', roFlag = 0 (Full Access di HP PT)
 */
export function encodeSyncPayload({ senderRole, profile, sessions }) {
  if (!profile) throw new Error('Profil aktif tidak ditemukan.');
  if (!Array.isArray(sessions) || sessions.length === 0) {
    throw new Error('Pilih minimal 1 sesi latihan untuk dibuat menjadi QR Code.');
  }

  const isFromCoach = senderRole === 'coach';
  const roleCode = isFromCoach ? 'P' : 'C';
  const roFlag = isFromCoach ? 1 : 0;

  const compactSessions = sessions.map((s) => {
    const compactDate = String(s.date || '').replace(/-/g, '');
    const att = ATT_TO_CODE[s.attendance] || 'H';
    const wArr = (s.weights || []).map((w) => [
      w.exerciseName,
      (w.sets || []).map((st) => [Number(st.reps) || 0, Number(st.weightKg) || 0])
    ]);
    const cArr = (s.cardios || []).map((c) => [
      c.typeName,
      c.isTreadmill ? 1 : 0,
      Number(c.durationMin) || 0,
      c.isTreadmill ? Number(c.speedKmh) || 0 : 0,
      c.isTreadmill ? Number(c.inclinePct) || 0 : 0,
      c.isTreadmill ? 0 : Number(c.met) || 6
    ]);
    return [
      s.syncKey || makeUid('sk'),
      compactDate,
      att,
      String(s.notes || '').slice(0, 120),
      wArr,
      cArr
    ];
  });

  const packet = [
    1,
    roleCode,
    roFlag,
    [
      profile.name,
      Number(profile.heightCm) || 170,
      Number(profile.weightKg) || 65,
      Number(profile.age) || 25
    ],
    compactSessions
  ];

  const encoded = PREFIX + b64UrlEncodeUtf8(JSON.stringify(packet));
  if (encoded.length > 2300) {
    throw new Error(
      `Data terlalu padat untuk satu QR Code (${sessions.length} sesi). Pilih maksimal 1-5 sesi per QR agar mudah di-scan lewat WhatsApp.`
    );
  }
  return encoded;
}

export function decodeSyncPayload(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed.startsWith(PREFIX)) {
    throw new Error('QR Code bukan format sesi latihan FitSync.');
  }

  let packet;
  try {
    const jsonStr = b64UrlDecodeUtf8(trimmed.slice(PREFIX.length));
    packet = JSON.parse(jsonStr);
  } catch {
    throw new Error('Data QR Code rusak atau tidak terbaca utuh.');
  }

  if (!Array.isArray(packet) || packet[0] !== 1) {
    throw new Error('Versi format QR Code tidak didukung.');
  }

  const [, roleCode, roFlag, profArr, sessArr] = packet;
  const senderRole = roleCode === 'P' ? 'coach' : 'client';
  const readOnlyFlag = roFlag === 1;

  const profile = {
    name: String(profArr?.[0] || 'Client').trim(),
    heightCm: Number(profArr?.[1]) || 170,
    weightKg: Number(profArr?.[2]) || 65,
    age: Number(profArr?.[3]) || 25
  };

  const sessions = (sessArr || []).map((item) => {
    const [syncKey, rawDate, attCode, notes, wArr, cArr] = item;
    const formattedDate =
      rawDate && rawDate.length === 8
        ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
        : rawDate;

    const weights = (wArr || []).map((w, idx) => ({
      id: `wq_${Date.now()}_${idx}`,
      exerciseName: w[0],
      sets: (w[1] || []).map((st) => ({
        reps: Number(st[0]) || 0,
        weightKg: Number(st[1]) || 0
      }))
    }));

    const cardios = (cArr || []).map((c, idx) => ({
      id: `cq_${Date.now()}_${idx}`,
      typeName: c[0],
      isTreadmill: c[1] === 1,
      durationMin: Number(c[2]) || 0,
      speedKmh: c[1] === 1 ? Number(c[3]) || 0 : null,
      inclinePct: c[1] === 1 ? Number(c[4]) || 0 : null,
      met: c[1] === 1 ? null : Number(c[5]) || 6
    }));

    return {
      syncKey: String(syncKey || `sk_${formattedDate}`),
      date: formattedDate,
      attendance: CODE_TO_ATT[attCode] || 'hadir',
      notes: String(notes || ''),
      weights,
      cardios
    };
  });

  return {
    senderRole,
    readOnlyFlag,
    profile,
    sessions
  };
}

/**
 * Menyimpan hasil scan QR ke IndexedDB (Dexie) sesuai Skenario A & Skenario B
 */
export async function applyDecodedSyncPayload(decoded) {
  const meta = await getAppMeta();
  const receiverRole = meta.role || 'client';

  let targetProfile = null;

  if (receiverRole === 'coach') {
    // Skenario B: PT memindai QR dari Client -> cari nama profil client atau buat baru, beri akses penuh
    const matched = await db.profiles
      .filter((p) => p.name.toLowerCase() === decoded.profile.name.toLowerCase())
      .first();

    if (!matched) {
      targetProfile = await upsertProfile(decoded.profile);
    } else {
      targetProfile = await upsertProfile({
        uid: matched.uid,
        name: matched.name,
        heightCm: decoded.profile.heightCm,
        weightKg: decoded.profile.weightKg,
        age: decoded.profile.age
      });
    }
    await setActiveProfile(targetProfile.uid);
  } else {
    // Skenario A: Client memindai QR dari PT -> masuk ke profil aktif Client
    if (meta.activeProfileUid) {
      targetProfile = await db.profiles.where('uid').equals(meta.activeProfileUid).first();
    }
    if (!targetProfile) {
      targetProfile = (await db.profiles.toCollection().first()) || (await upsertProfile(decoded.profile));
      await setActiveProfile(targetProfile.uid);
    }
  }

  // Enkapsulasi aturan Read-Only:
  // Client yang menerima QR berpenanda readOnlyFlag=true dari PT wajib dikunci Read-Only.
  // PT yang menerima QR dari Client selalu mendapat Akses Penuh (readOnly = false).
  const enforceReadOnly = receiverRole === 'client' && decoded.readOnlyFlag === true;
  const sourceTag = decoded.senderRole === 'coach' ? 'qr_coach' : 'qr_client';

  let added = 0;
  let updated = 0;

  for (const ses of decoded.sessions) {
    const existing = await db.sessions
      .where('[profileUid+syncKey]')
      .equals([targetProfile.uid, ses.syncKey])
      .first();

    await saveWorkoutSession(
      {
        id: existing?.id,
        syncKey: ses.syncKey,
        profileUid: targetProfile.uid,
        date: ses.date,
        attendance: ses.attendance,
        notes: ses.notes,
        readOnly: enforceReadOnly,
        source: sourceTag,
        weights: ses.weights,
        cardios: ses.cardios
      },
      { allowOverwriteReadOnly: true }
    );

    if (existing) updated++;
    else added++;
  }

  return {
    targetProfile,
    enforceReadOnly,
    senderRole: decoded.senderRole,
    added,
    updated,
    total: decoded.sessions.length
  };
}

/**
 * Render kartu QR Code resolusi tajam ke elemen Canvas (tahan kompresi gambar WhatsApp)
 */
export async function renderSyncQRCardToCanvas(canvas, payloadText, { subtitle, readOnly }) {
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, payloadText, {
    errorCorrectionLevel: 'M',
    margin: 3,
    width: 340,
    color: {
      dark: '#000000',
      light: '#ffffff'
    }
  });

  const headerH = 70;
  const footerH = 46;
  const width = Math.max(380, qrCanvas.width + 40);
  const height = qrCanvas.height + headerH + footerH;

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Header gelap
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, headerH - 8);

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FITSYNC OFFLINE QR SYNC', width / 2, 26);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(subtitle || 'Scan di Aplikasi FitSync', width / 2, 47);

  const offsetX = Math.floor((width - qrCanvas.width) / 2);
  ctx.drawImage(qrCanvas, offsetX, headerH);

  ctx.fillStyle = readOnly ? '#dc2626' : '#059669';
  ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(
    readOnly ? 'MODE: PT -> CLIENT (READ-ONLY)' : 'MODE: CLIENT -> PT (FULL ACCESS)',
    width / 2,
    height - 18
  );

  return canvas;
}

/**
 * Membaca QR Code dari file gambar / screenshot galeri HP (iOS Safari & Android WebView)
 * Menggunakan html5-qrcode scanFileV2 sebagai engine utama + multi-scale jsQR fallback
 * agar tangguh membaca screenshot layar penuh WhatsApp.
 */
export async function scanQRFromGalleryFile(imageFile) {
  if (!imageFile) throw new Error('Pilih file gambar QR dari galeri terlebih dahulu.');

  // 1. Coba melalui Html5Qrcode.scanFileV2 pada container sementara tersembunyi
  const tempDivId = `qr_file_tmp_${Date.now()}`;
  const tempDiv = document.createElement('div');
  tempDiv.id = tempDivId;
  tempDiv.style.display = 'none';
  document.body.appendChild(tempDiv);

  try {
    const scanner = new Html5Qrcode(tempDivId);
    const res = await scanner.scanFileV2(imageFile, false);
    scanner.clear();
    tempDiv.remove();
    if (res?.decodedText) return res.decodedText;
  } catch {
    tempDiv.remove();
  }

  // 2. Multi-scale Canvas Fallback (jsQR) untuk screenshot WhatsApp beresolusi tinggi / margin lebar
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar dari galeri perangkat.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format file gambar tidak didukung.'));
      img.onload = () => {
        const scales = [1, 0.75, 0.5, 1.35];
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        for (const scale of scales) {
          const w = Math.max(120, Math.round(img.naturalWidth * scale));
          const h = Math.max(120, Math.round(img.naturalHeight * scale));
          if (w > 2600 || h > 2600) continue;

          canvas.width = w;
          canvas.height = h;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          const imgData = ctx.getImageData(0, 0, w, h);
          const found = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
          if (found?.data) {
            resolve(found.data);
            return;
          }
        }

        reject(
          new Error(
            'QR Code tidak ditemukan pada gambar tersebut. Pastikan area kotak QR terlihat jelas dan tidak terpotong.'
          )
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(imageFile);
  });
}
