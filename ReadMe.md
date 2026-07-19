# 📧 Nge-Email

**Email Otomatis untuk Mendapatkan Intern.** Tool otomatis untuk kirim lamaran magang ke banyak recruiter sekaligus, plus dashboard web dan launcher CLI interaktif.

---

## 🎯 Tentang Project

Nge-Email dibuat buat mahasiswa/fresh graduate yang lagi cari kesempatan magang di Indonesia. Proses "cold email" ke banyak perusahaan itu repetitif dan makan waktu: buka Gmail, compose, ganti nama & perusahaan, lampirin CV, kirim, ulangi puluhan-ratusan kali, plus harus inget-inget siapa aja yang udah dihubungi biar gak dobel kirim.

Nge-Email otomasi seluruh proses itu. Kamu isi profil, resume, dan template email sekali lewat dashboard, upload daftar recruiter/perusahaan tujuan, klik "Kirim Campaign", dan sistem yang urus sisanya: personalisasi tiap email, jeda antar kirim biar gak kena spam filter, dan pelacakan status biar gak ada yang dobel dikirimi.

## 🛠️ Tech Stack

* **Backend**: Node.js + Express (REST API sederhana, tanpa framework berat)
* **Autentikasi**: Google OAuth2 (`google-auth-library`) sebagai cara utama login Gmail secara aman, App Password sebagai fallback
* **Pengiriman email**: Nodemailer (SMTP ke Gmail, XOAUTH2 untuk OAuth atau app password biasa)
* **Penyimpanan data**: File-based (JSON + CSV di disk), gak pakai database karena ini tool single-user yang jalan lokal
* **Frontend**: Vanilla HTML/CSS/JS, tanpa framework dan tanpa build step, biar ringan dan gampang di-tweak
* **CLI**: `@clack/prompts` (menu interaktif arrow-key), `figlet` (banner ASCII), `chalk` (warna terminal), `open` (auto-buka browser)
* **Upload file**: Multer

## 🏗️ Arsitektur

Nge-Email punya dua entry point yang saling terhubung:

1. **`start.js`** (root): launcher CLI. Dijalankan lewat `node start.js` atau double-click `start.bat`. Nawarin login Google dulu (opsional, session-only di memory), lalu kasih pilihan: buka dashboard web (spawn `server.js` sebagai child process, token sesi diteruskan lewat environment variable, bukan file) atau mode Quick Access (info lowongan langsung di terminal).

2. **`server/server.js`**: Express app yang menyajikan dashboard web sekaligus REST API (`/api/*`). Semua state (profil, resume, template, daftar recruiter, status kirim) disimpan sebagai file JSON/CSV lokal di folder `server/`, masing-masing dikelola oleh modul kecil di `server/lib/` yang cuma bertanggung jawab atas satu domain (`profiles.js`, `resumes.js`, `templates.js`, `recruiters.js`, `campaign.js`, `googleAuth.js`, `config.js`), gampang ditelusuri, gampang diubah satu-satu.

Login Google didesain **ephemeral/session-only** (mirip ZTNA): token OAuth cuma hidup di memory proses, gak pernah ditulis ke disk. Begitu aplikasi ditutup, sesi otomatis hilang dan harus login ulang, jadi walau file project diakses orang lain, gak ada token Google yang bocor lewat file.

Dashboard (`server/public/`) murni vanilla JS yang ngobrol ke backend lewat `fetch()` ke REST API, tanpa bundler/build step, jadi bisa langsung dibuka dan diedit tanpa tooling tambahan.

---

## 🚀 Cara Menjalankan

**Paling gampang (Windows):** double-click `start.bat` di folder project. Terminal otomatis kebuka, install dependency sendiri kalau belum ada, lalu muncul menu interaktif. Gak perlu ngetik apa-apa.

**Lewat terminal manual (kalau mau):**

```
npm install
npm start
```

Sebelum menu utama, akan ditawarkan **login Google** dulu (opsional, bisa di-skip). Kalau login, browser kebuka ke halaman Google asli, password kamu gak pernah lewat aplikasi ini, dan koneksinya cuma disimpan di memory, otomatis hilang begitu aplikasi ditutup.

Lalu muncul menu interaktif (panah atas/bawah + Enter):

* **🌐 Akses via Web**: nyalain dashboard, otomatis print URL & buka browser. Di sini kamu atur profil, upload resume, kelola daftar recruiter, dan kirim campaign email.
* **⚡ Quick Access via Terminal**: cek cepat lowongan magang sesuai preferensi yang sudah diatur di dashboard, langsung tampil di terminal (tabel perusahaan + posisi + deadline).
* **🚪 Keluar**

---

## 📌 Fitur

* 🔐 Login Google (OAuth) sebagai cara utama autentikasi, ephemeral (session hilang tiap ditutup), atau App Password sebagai alternatif
* 👤 Sampai 3 profil pengirim tersimpan (nama/kampus/posisi beda-beda), tinggal pilih mana yang aktif
* 📎 Sampai 10 resume tersimpan dengan label sendiri (misal "Data Analyst", "IT Security"), tinggal pilih mana yang aktif
* ✍️ Template email custom sampai 5, atau pakai template standar, dengan placeholder ({{nama_hrd}}, {{perusahaan}}, dst) yang otomatis keisi
* 📄 Kelola daftar recruiter (CSV) langsung dari dashboard, tambah/hapus baris atau upload file baru
* 📧 Kirim email lamaran personalisasi via Nodemailer
* ⏱️ Jeda otomatis antar email biar gak kena spam filter
* ✅ Anti-duplikat: recruiter yang sudah dikirimi otomatis dilewati saat re-run, bisa direset manual buat testing ulang
* 📊 Live log & status pengiriman (terkirim/gagal/dilewati) di dashboard
* 🖥️ Launcher CLI dengan menu arrow-key, banner ASCII, auto-buka browser

---

## 📂 Struktur Project

```
project-root/
├── start.bat               # Double-click ini (Windows), auto-install & jalanin start.js
├── start.js                # Launcher CLI (menu Web / Quick Access)
├── package.json            # Dependency launcher
└── server/
    ├── server.js            # Express app (dashboard + API)
    ├── lib/
    │   ├── config.js          # Baca/tulis .env & job-prefs.json
    │   ├── googleAuth.js       # Login Google OAuth2, session in-memory saja
    │   ├── profiles.js         # CRUD profil pengirim (maks 3)
    │   ├── resumes.js          # CRUD resume (maks 10)
    │   ├── templates.js        # CRUD template email (maks 5 custom + standar)
    │   ├── campaign.js         # Logic kirim email + tracking status
    │   ├── recruiters.js       # CRUD recruiters.csv
    │   └── quickAccess.js      # Data lowongan untuk mode Quick Access
    ├── public/                # Frontend dashboard (HTML/CSS/JS)
    ├── recruiters.example.csv  # Contoh format, tracked
    ├── recruiters.csv          # Data recruiter asli kamu (tidak di-commit)
    ├── .env                    # Client ID/Secret, App Password (tidak di-commit)
    ├── .env.example
    ├── profiles.json            # Profil pengirim (tidak di-commit)
    ├── resumes.json + resumes/  # Resume tersimpan (tidak di-commit)
    ├── templates.json           # Template email custom (tidak di-commit)
    ├── sent-log.json            # Riwayat status kirim (tidak di-commit)
    └── job-prefs.json           # Preferensi pencarian lowongan (tidak di-commit)
```

---

## 🔐 Setup Login Google (OAuth)

Cara paling aman untuk kirim email: login langsung ke akun Google kamu, bukan pakai App Password. Sekali setup, dipakai selamanya.

1. Buka [console.cloud.google.com](https://console.cloud.google.com/), bikin project baru (nama bebas)
2. **APIs & Services → Library** → cari "Gmail API" → **Enable**
3. **APIs & Services → OAuth consent screen** → pilih **External** → isi nama app, email support/developer
4. Di bagian **Scopes**, tambahkan `https://mail.google.com/` (bukan `gmail.send`, karena aplikasi ini kirim email lewat SMTP langsung, bukan Gmail REST API, dan SMTP butuh scope yang ini). Ini masuk kategori "Restricted scope", tetap bisa dipakai test user tanpa verifikasi tambahan
5. Di bagian **Test users**, tambahkan email Gmail yang bakal dipakai kirim lamaran
6. **APIs & Services → Credentials → Create Credentials → OAuth Client ID** → Application type: **Desktop app** → Create
7. Copy **Client ID** dan **Client Secret**, paste ke dashboard di tab **Profil & Email**, bagian "Integrasi Google", klik **Hubungkan Akun Google**

Catatan: karena app belum diverifikasi Google (wajar untuk tool personal), nanti muncul peringatan "Google hasn't verified this app" saat login, tinggal klik **Continue**/**Advanced → Go to (nama app)**. Karena masih mode "Testing", cuma email yang didaftarkan sebagai test user yang bisa login, dan sesi login mungkin perlu diulang tiap ~7 hari (batasan Google untuk app belum-terverifikasi).

---

## ⚙️ Setup dari Nol

1. Double-click `start.bat` (dependency ke-install otomatis di percobaan pertama, agak lama sekali doang)
2. Saat ditawarkan login Google, login (lihat panduan OAuth di atas) atau skip dulu kalau mau pakai App Password
3. Pilih **Akses via Web**, browser otomatis kebuka ke `http://localhost:8000`
4. Di dashboard:
   * Tab **Profil & Email**: hubungkan akun Google, lalu tambah profil pengirim (sampai 3, pilih yang mana aktif)
   * Tab **Template Email**: pakai template standar atau bikin custom sampai 5, isi bebas pakai placeholder kayak `{{nama_hrd}}` dan `{{perusahaan}}`
   * Tab **Resume**: upload sampai 10 resume dengan label sendiri, pilih yang mana aktif
   * Tab **Daftar Recruiter**: tambah recruiter satu-satu atau upload CSV (`Name,Company,Email`)
   * Tab **Kirim Lamaran**: klik "Mulai Kirim Campaign", pantau log real-time. Ada tombol "Reset Status Kirim" buat kirim ulang ke recruiter yang sama pas lagi testing
   * Tab **Preferensi Lowongan**: isi kata kunci posisi & lokasi buat mode Quick Access

---

## ⚡ Mode Quick Access (Terminal)

Menampilkan daftar lowongan magang + deadline langsung di terminal, berdasarkan preferensi yang disimpan lewat dashboard.

> ⚠️ **Status saat ini:** data yang ditampilkan masih **contoh/demo**. Fitur scraping ke sumber lowongan asli (mis. Kalibrr/Glints/JobStreet) belum disambungkan, perlu konfirmasi sumber data yang diizinkan (bukan situs dengan proteksi anti-bot ketat seperti LinkedIn) sebelum diaktifkan.

---

## ⚠️ Catatan Penting

* Jangan kirim ratusan email sekaligus, disarankan maksimal 100–150 email/hari
* Selalu tes dulu pakai email sendiri sebelum kirim massal
* Kalau pakai cara alternatif (bukan OAuth), Gmail wajib pakai App Password, bukan password akun biasa
* Kirim hanya ke email yang memang dipublikasikan untuk lamaran kerja, jangan ke alamat sembarangan

---

## 🙏 Kredit

Dikembangkan dari [Internship-finder-automation-tool](https://github.com/CodewithRohitRajput/Internship-finder-automation-tool) oleh Rohit Rajput, dengan perbaikan bug, dashboard web, launcher CLI, dan template Bahasa Indonesia.
