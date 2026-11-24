# Ruang Kelas

Prototipe ruang kelas 3D dengan multiplayer. Guru membuat kelas dan membagikan kode enam karakter. Pemain bergabung menggunakan kode dan nama opsional; selama kursi masih tersedia, mereka masuk sebagai avatar murid yang dapat bergerak. Murid acak dari guru dan pemain berbagi kapasitas 20 kursi. Jika penuh, pemain bergabung sebagai penonton CCTV. Gerakan guru dan pemain murid terhalang meja dan kursi; murid NPC memakai jalur masuk scripted. CCTV juga dapat bergabung langsung. Keadaan guru, pemain, murid, pintu, chat, dan papan tulis dikirim melalui WebSocket. Data sesi disimpan sementara di memori server dan koneksi yang terputus ditahan selama 30 detik untuk reconnect. Buku membuka katalog materi kelas VII dengan aktivitas interaktif. Guru dan murid pemain dapat menulis di satu papan bersama saat berdiri dekat dan menghadap ke papan.

## Menjalankan

```sh
npm install
npm run dev
```

Buka alamat lokal. Buat kelas sebagai guru di satu browser, lalu masukkan kode kelas di perangkat lain. Pemain masuk sebagai murid selama kursi tersedia, atau otomatis menjadi penonton CCTV jika kelas penuh. Jalankan server pada alamat yang dapat dijangkau perangkat lain saat menguji jaringan lokal.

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
