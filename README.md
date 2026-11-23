# Ruang Kelas

Prototipe ruang kelas 3D dengan sesi multiplayer dua role: seorang guru mengendalikan kelas dan satu client CCTV menonton seluruh kegiatan. Guru membuat kelas dan membagikan kode enam karakter; CCTV memasukkan kode tersebut untuk bergabung. Keadaan guru, gerakan murid, pintu, chat, dan papan tulis dikirim melalui WebSocket. Data sesi disimpan sementara di memori server dan slot yang terputus ditahan selama 30 detik untuk reconnect. Kode kelas berisi 20 kursi, murid yang masuk berjalan menuju kursi acak, dan murid sesekali melakukan gerakan kecil serta simulasi chat. Buku membuka katalog materi kelas VII dengan aktivitas interaktif. Papan tulis menyimpan gambar lokal dan mengirim snapshot ke CCTV.

## Menjalankan

```sh
npm install
npm run dev
```

Buka alamat lokal. Buat kelas sebagai guru di satu browser, lalu masukkan kode kelas di browser lain untuk membuka CCTV. Jalankan server pada alamat yang dapat dijangkau kedua perangkat saat menguji jaringan lokal.

## Kontrol

- `W A S D` atau tombol panah: bergerak
- `Space`: melompat singkat saat berdiri
- CCTV: seret mouse untuk menoleh dari sudut belakang atas kelas dan gunakan scroll untuk zoom
- Mouse: melihat sekeliling
- `E`: buka papan tulis saat mengarah ke papan, atau duduk/berdiri saat dekat kursi
- Guru: klik **Masukkan murid** untuk menempatkan murid ke kursi kosong secara acak
- Arahkan pandangan ke buku di meja lalu tekan `E` untuk memilih mata pelajaran dan mengerjakan aktivitas
- Ponsel: joystick kiri untuk bergerak, geser area kelas untuk melihat, tombol **Lompat** untuk melompat, lalu ketuk tombol aksi saat muncul
- `Esc`: lepaskan pointer; di papan tulis, tutup jendela

## Materi sekolah

Peta materi inti Kurikulum Merdeka untuk SMP kelas VII–IX dan SMA kelas X–XII dicatat di [docs/kurikulum](docs/kurikulum/README.md). Dokumen itu membedakan mata pelajaran wajib dan pilihan serta mencatat sumber CP resmi.
