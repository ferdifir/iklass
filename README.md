# Ruang Kelas

Prototipe ruang kelas 3D dengan multiplayer. Guru membuat kelas dan membagikan kode enam karakter. Pemain bergabung menggunakan kode dan nama opsional; selama kursi masih tersedia, mereka masuk sebagai avatar murid yang dapat bergerak, berjalan lewat pintu, dan memakai satu dari 20 kursi. Jika kursi penuh, pemain bergabung sebagai penonton CCTV. Gerakan guru dan pemain terhalang meja dan kursi. CCTV juga dapat bergabung langsung. Gerakan real-time dikirim melalui WebSocket dan tetap di memori server. Kode kelas, token sesi, nama, tampilan, kursi, dan hordeng disimpan di SQLite (`data/classroom.sqlite`), sehingga sesi player/CCTV dapat disambung kembali hingga 30 menit setelah koneksi putus. Kelas ditutup jika guru tidak tersambung kembali dalam 30 detik. Pose live, coretan papan, dan PDF belum dipulihkan setelah proses server dimulai ulang. Buku membuka katalog materi kelas VII dengan aktivitas interaktif. Guru dan murid pemain dapat menulis di satu papan bersama saat berdiri dekat dan menghadap ke papan.

## Menjalankan

```sh
npm install
npm run dev
```

Memerlukan Node.js 22.13 atau lebih baru. Lokasi database dapat diubah dengan `DATABASE_PATH`, dan masa pemulihan sesi player/CCTV dengan `PLAYER_SESSION_TTL_MS` (default 30 menit).

Buka alamat lokal. Buat kelas sebagai guru di satu browser, lalu masukkan kode kelas di perangkat lain. Pemain masuk sebagai murid selama kursi tersedia, atau otomatis menjadi penonton CCTV jika kelas penuh. Jalankan server pada alamat yang dapat dijangkau perangkat lain saat menguji jaringan lokal.

## Studio konten

Pilih **Buka Studio** di lobi untuk memutar, mengedit, dan merekam adegan kelas dari naskah JSON. Pilih **Cerita Rendra** untuk contoh produksi horor lengkap dengan 21 pemeran, objek dinamis, audio, dan efek kamera. Lihat [format naskah v1/v2 dan daftar aksi](src/studio/README.md).

## Aplikasi mobile dan offline

Ruang Kelas dapat dipasang dari browser yang mendukung PWA melalui tombol **Pasang aplikasi** atau menu instalasi browser. Pemasangan di perangkat selain localhost memerlukan HTTPS. App shell dan aset yang sudah dibangun disimpan untuk dibuka kembali tanpa jaringan; materi pelajaran yang pernah dimuat juga tersedia dari cache. Kelas multiplayer, CCTV, chat, papan tulis bersama, dan presentasi tetap memerlukan koneksi ke server.

## Kontrol

- `W A S D` atau tombol panah: bergerak
- `Space`: melompat singkat saat berdiri
- Pemain: avatar berjalan dari pintu ke kursi yang dialokasikan, lalu duduk; tekan `E` untuk berdiri dan bergerak
- CCTV: seret mouse untuk menoleh dari sudut belakang atas kelas dan gunakan scroll untuk zoom
- Mouse: melihat sekeliling
- `E`: buka papan tulis saat mengarah ke papan, atau duduk/berdiri saat dekat kursi
- Arahkan pandangan ke buku di meja lalu tekan `E` untuk memilih mata pelajaran dan mengerjakan aktivitas
- Ponsel: sentuh area kiri-bawah (setengah lebar dan sepertiga bawah layar) untuk memunculkan joystick sementara; geser area lain untuk melihat, gunakan **Lompat** dan tombol aksi saat muncul
- `Esc`: lepaskan pointer; di papan tulis, tutup jendela

## Materi sekolah

Peta materi inti Kurikulum Merdeka untuk SMP kelas VII–IX dan SMA kelas X–XII dicatat di [docs/kurikulum](docs/kurikulum/README.md). Dokumen itu membedakan mata pelajaran wajib dan pilihan serta mencatat sumber CP resmi.

Materi buku kelas VII dimuat dinamis dari satu file JSON per pelajaran di [content/lessons](content/lessons/README.md). Ikuti format [lesson.schema.json](content/lessons/lesson.schema.json); katalog membaca file saat dibuka.
