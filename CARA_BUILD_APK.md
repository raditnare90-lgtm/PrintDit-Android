# Cara Build APK PrintDit (Native Android — Izin HP, Galeri & Print Wi-Fi 100% Jalan)

Project ini sudah berisi kode native Android lengkap (`AndroidManifest.xml` + `MainActivity.java`) yang otomatis:
- Memunculkan **popup izin sistem Android asli** saat dibuka (Foto/Media/Galeri, Kamera, Notifikasi, Wi-Fi/Perangkat Terdekat, Bluetooth, Lokasi).
- Membuka **Galeri & File HP asli** (`onShowFileChooser` multi-foto & PDF).
- Memindai **printer Wi-Fi otomatis via NsdManager (mDNS)** dan memasukkan nama printer langsung ke aplikasi.
- Mencetak langsung lewat **Android PrintManager asli** (HP Smart Tank, Epson, Canon, Brother, Mopria).

---

## Cara 1 — Build APK Gratis via GitHub (Tanpa Install Android Studio!)
1. Buat repository baru di GitHub (misal `printdit-android`).
2. Upload seluruh isi folder project ini ke repository tersebut (termasuk folder `.github/workflows/build-apk.yml`).
3. Buka tab **Actions** di GitHub → klik workflow **Build PrintDit Android APK** → tunggu ±2 menit hingga centang hijau.
4. Di bagian bawah halaman workflow, unduh artifact **`PrintDit-Android-APK`** → di dalamnya ada `app-debug.apk` siap install di HP Android Anda!

## Cara 2 — Build APK di Android Studio
1. Buka **Android Studio** → **Open** → pilih folder `PrintDit_Android_Native`.
2. Tunggu Gradle Sync selesai.
3. Klik menu **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. File `.apk` langsung jadi di `app/build/outputs/apk/debug/app-debug.apk`.
