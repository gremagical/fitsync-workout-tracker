# FitSync — Workout & Personal Trainer Tracker (Client & PT)

Aplikasi **Workout Tracker** yang terpisah menjadi dua aplikasi independen — **FitSync Client** dan **FitSync PT** — dengan dukungan **PWA iPhone/iOS** serta **Android APK (Capacitor 6)**. Dibangun menggunakan **React 18**, **Vite 5**, **Tailwind CSS**, **Dexie.js (IndexedDB)**, dan **html5-qrcode**.

## Tautan Langsung (PWA iPhone & Unduh APK Android)

### PWA iPhone / iPad (Safari) & Web
- **Halaman Pilih Aplikasi:** https://gremagical.github.io/fitsync-workout-tracker/
- **FitSync Client:** https://gremagical.github.io/fitsync-workout-tracker/client/
- **FitSync PT:** https://gremagical.github.io/fitsync-workout-tracker/pt/

### Installer Android (`.apk`)
- **Unduh `FitSync-Client.apk` & `FitSync-PT.apk`:** https://github.com/gremagical/fitsync-workout-tracker/releases/tag/latest-apk
- **Status Build CI/CD (GitHub Actions):** https://github.com/gremagical/fitsync-workout-tracker/actions

---

## Dua Aplikasi Terpisah (Client & PT)

Keduanya memiliki nama aplikasi, manifest PWA, database lokal, dan `applicationId` Android yang terpisah sehingga dapat di-install berdampingan di perangkat yang sama:

| Fitur | FitSync Client | FitSync PT |
| :--- | :--- | :--- |
| **Peran** | Personal Workout Tracker | Coach & Personal Trainer (Multi-Client) |
| **Android `appId`** | `com.fitsync.client` | `com.fitsync.pt` |
| **Output Build Web** | `dist-client/` | `dist-pt/` |
| **Database Lokal** | `FitSyncClientDB` | `FitSyncPTDB` |
| **Aksen Warna** | Electric Lime | Blaze Orange |

---

## Fitur Utama

- **Tema Gym Light & Dark Mode:** Tampilan bersih bergaya aplikasi fitness native dengan tombol switch **Dark Mode** dan **Light Mode** di header maupun halaman Profil.
- **Grafik Tren Progres & Total Kalori:**
  - Mode **Semua Gerakan (Total Sesi)** untuk melihat total kalori terbakar (beban + kardio digabung otomatis), total volume beban, dan total repetisi per hari tanpa hitung satu per satu.
  - Mode **Per Variasi Gerakan** untuk memantau beban terberat (`kg`), repetisi tertinggi, atau volume sesi.
  - Dilengkapi rincian kalori **Beban vs Kardio** saat mengetuk titik pada grafik.
- **Sinkronisasi QR Code 2-Arah:** Kirim & terima riwayat latihan antara **FitSync PT** dan **FitSync Client** via kamera atau gambar galeri.
- **Cadangan & Pemulihan Data:** Export dan Import penuh ke format **JSON** maupun **CSV**.

---

## Cara Menjalankan di Lokal

### Melalui npm (Node.js LTS)
```bash
npm install

# Development server
npm run dev:client   # http://localhost:8080 (FitSync Client)
npm run dev:pt       # http://localhost:8081 (FitSync PT)

# Build produksi (membuat dist-client/ dan dist-pt/)
npm run build
npm run build:client
npm run build:pt
```

### Klik 2x di Windows
- **`Jalankan_Client.bat`** — menjalankan **FitSync Client** di `http://localhost:8080`
- **`Jalankan_PT.bat`** — menjalankan **FitSync PT** di `http://localhost:8081`

---

## Cara Install di iPhone / iPad (Safari)

1. Buka link **FitSync Client** (`/client/`) atau **FitSync PT** (`/pt/`) di **Safari**.
2. Ketuk ikon **Share (Bagikan)** di bilah bawah Safari.
3. Pilih **"Add to Home Screen / Tambah ke Layar Utama"**.

---

## Cara Build APK Android Secara Lokal

Pastikan **JDK 17+** dan **Android SDK (`ANDROID_HOME`)** sudah terpasang, lalu gunakan salah satu cara berikut:

### Klik 2x di Windows
- **`Build_APK_Client.bat`** → menghasilkan `apk-output/FitSync-Client.apk`
- **`Build_APK_PT.bat`** → menghasilkan `apk-output/FitSync-PT.apk`

### Melalui Command Line
```bash
npm run android:apk:client
npm run android:apk:pt
```
