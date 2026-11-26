import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Menyimpan atau membagikan file teks (JSON / CSV) secara lintas platform:
 * - Di Capacitor Android (.apk): Tulis ke Cache lalu buka dialog Share / Simpan native Android
 * - Di Safari iOS / Mobile PWA: Gunakan Web Share API file jika didukung, atau unduh Blob
 * - Di Browser Desktop: Unduh langsung melalui anchor Blob
 */
export async function saveOrShareTextFile(filename, textContent, mimeType = 'application/json') {
  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: textContent,
      directory: Directory.Cache,
      encoding: Encoding.UTF8
    });
    await Share.share({
      title: filename,
      text: `Cadangan Data FitSync (${filename})`,
      url: written.uri,
      dialogTitle: 'Simpan atau Bagikan File Backup'
    });
    return;
  }

  const blob = new Blob([textContent], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Mengunduh atau membagikan gambar PNG QR Code (langsung siap kirim ke WhatsApp di iOS & Android)
 */
export async function saveOrShareCanvasPNG(canvas, filename, shareTitle = 'QR Sesi Latihan FitSync') {
  const dataUrl = canvas.toDataURL('image/png');

  if (Capacitor.isNativePlatform()) {
    const base64Data = dataUrl.split(',')[1];
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache
    });
    await Share.share({
      title: shareTitle,
      text: shareTitle,
      url: written.uri,
      dialogTitle: 'Kirim Gambar QR via WhatsApp / Simpan'
    });
    return;
  }

  // Di Safari iOS & Mobile Browser modern: dukung Share Sheet langsung ke WhatsApp bila diminta
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  if (blob && navigator.canShare) {
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: shareTitle,
          files: [file]
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
