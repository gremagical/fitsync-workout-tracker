# FitSync — Offline-First Workout & PT Tracker (PWA iOS + Capacitor Android)

Aplikasi **Workout Tracker 100% Offline & Bebas Iklan** yang dibangun menggunakan **React 18**, **Vite 5**, **Tailwind CSS**, **Dexie.js (IndexedDB)**, **html5-qrcode**, dan **Capacitor 6 Android**. Kode yang sama dapat di-install sebagai **PWA Offline di Safari iOS / Chrome** sekaligus di-build langsung menjadi file **`.apk` Android**.

## Tautan Langsung (GitHub Pages & Unduh APK)

- **Buka & Install PWA (Safari iOS / Browser):** https://gremagical.github.io/fitsync-workout-tracker/
- **Unduh File `.apk` Android Terbaru:** https://github.com/gremagical/fitsync-workout-tracker/releases/tag/latest-apk
- **Status CI/CD GitHub Actions:** https://github.com/gremagical/fitsync-workout-tracker/actions

---

## Arsitektur Teknologi

- **Frontend & UI:** React 18 + Vite 5 + Tailwind CSS + Lucide Icons (100% dibundel lokal tanpa CDN eksternal).
- **Database Lokal Offline:** **Dexie.js** (`FitSyncDexieDB` di atas IndexedDB) dengan `dexie-react-hooks` (`useLiveQuery`) dan `navigator.storage.persist()` agar aman dari penghapusan cache otomatis di iOS/Android.
- **PWA Offline & Safari iOS:** `vite-plugin-pwa` (Workbox `generateSW`), `public/manifest.json` lengkap, `apple-mobile-web-app-capable`, `viewport-fit=cover` (mendukung *safe-area* iPhone Notch/Dynamic Island), serta ikon PNG khusus `apple-touch-icon.png` (180×180), `192×192`, `512×512`, dan `maskable`.
- **QR Code Generator & Scanner 2-Arah:**
  - Generator lokal memakai `qrcode` (kartu QR kontras tinggi tahan kompresi gambar WhatsApp).
  - Scanner berbasis web memakai **`html5-qrcode`** (mendukung akses kamera belakang langsung `facingMode: "environment"` sekaligus pembacaan file gambar/screenshot dari galeri HP di Safari iOS maupun Android WebView, diperkuat *multi-scale fallback* `jsqr`).
- **Native Android Target:** **Capacitor 6 (`@capacitor/android`)** lengkap dengan proyek Gradle di folder `android/`, plugin `@capacitor/filesystem` & `@capacitor/share`, serta konfigurasi izin kamera & galeri di `AndroidManifest.xml`.

---

## Cara Menjalankan di Lokal (Development & Preview)

### Opsi 1: Melalui npm (Node.js LTS)
```bash
npm install
npm run dev      # Menjalankan Vite dev server di http://localhost:8080
npm run build    # Membuat production bundle PWA di folder dist/
npm run preview  # Menjalankan preview production PWA di http://localhost:8080
```

### Opsi 2: Klik 2x Tanpa Terminal (Windows)
Klik 2x file **`Jalankan_Aplikasi.bat`** untuk langsung menyajikan hasil build produksi `dist/` di `http://localhost:8080`.

---

## Cara Install sebagai PWA Offline di Safari iOS (iPhone / iPad)

1. Deploy isi folder `dist/` ke hosting statis HTTPS (seperti Cloudflare Pages / Netlify / Vercel) atau akses melalui jaringan Wi-Fi lokal.
2. Buka alamat aplikasi menggunakan **Safari** di iPhone/iPad.
3. Ketuk tombol **Share (Bagikan)** di bilah bawah Safari, lalu pilih **"Add to Home Screen / Tambah ke Layar Utama"**.
4. Buka ikon **FitSync** dari layar utama iPhone — Service Worker (`sw.js`) telah menyimpan seluruh aset aplikasi sehingga berjalan **100% tanpa koneksi internet (Airplane Mode)**.

---

## Cara Build Menjadi File `.apk` Android (Capacitor)

Folder `android/` sudah dikonfigurasi penuh di dalam proyek ini (`appId: com.fitsync.workout`).

### Cara 1: Lewat Android Studio (Direkomendasikan)
1. Jalankan sinkronisasi build web terbaru ke Android:
   ```bash
   npm run cap:sync
   ```
2. Buka proyek `android/` di **Android Studio** (atau jalankan `npm run android:open`).
3. Di menu atas Android Studio, pilih **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. File `.apk` siap dipasang dari `android/app/build/outputs/apk/debug/app-debug.apk`.

### Cara 2: Lewat Command Line / Script Otomatis
Pastikan **JDK 17+** dan **Android SDK (`ANDROID_HOME`)** sudah terpasang, lalu jalankan salah satu:
```bash
npm run android:apk:debug
```
atau klik 2x file **`Build_APK_Android.bat`**.
