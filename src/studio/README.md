# Panduan penulisan naskah Studio iKlass

Jalankan iKlass seperti biasa dan pilih **Buka Studio** di lobi. Naskah contoh langsung dimuat. Ubah naskah di panel lalu pilih **Terapkan**, atau buka berkas JSON yang sudah disiapkan. **Unduh JSON** menyimpan naskah yang sedang diedit. Naskah terakhir yang berhasil diterapkan tersimpan di browser. Pakai daftar **Lompat ke aba-aba** atau garis waktu untuk memeriksa shot dan **Awal** untuk mengulang.

Untuk merekam, mulai aplikasi screen recorder lalu pilih **Mode rekam**. Studio mencoba masuk layar penuh, menyembunyikan panel, dan memberi hitung mundur tiga detik. Tekan Escape untuk kembali ke editor. Pada akhir adegan, Studio menahan gambar terakhir dan menampilkan tombol **Kembali ke editor**. Dialog tampil sebagai teks dengan animasi mulut sederhana; versi 2 juga mendukung TTS, rekaman dialog, musik, dan efek suara.

## Berikan panduan ini ke chatbot

Lampirkan panduan ini, [skema JSON v1/v2](naskah.schema.json), dan salah satu contoh lengkap ([ujian mendadak](contoh.json) atau [pinjam pensil](contoh-belajar.json)). Lalu salin instruksi berikut dan isi brief episodenya.

> Buat satu naskah untuk Studio iKlass sesuai skema JSON dan katalog aksi di panduan terlampir. Keluarkan hanya satu objek JSON valid, tanpa Markdown, komentar, atau koma setelah elemen terakhir. Gunakan hanya aksi, jenis properti dan shot yang didukung. Deklarasikan semua pemeran, properti, dan titik buatan sebelum merujuk namanya. Susun aba-aba sesuai waktu. Periksa setiap durasi, rute, perpindahan benda, dan perpindahan kamera. Isi dialog sebagai subtitle. Kembalikan JSON yang siap ditempel ke Studio.
>
> Brief episode: [judul, premis, daftar tokoh, target durasi, dan aksi yang ingin diperlihatkan].

Skema memeriksa struktur dan parameter. Studio juga memeriksa apakah nama pemeran, benda, dan titik benar-benar tersedia serta apakah aba-aba berakhir sebelum episode selesai. Setelah menerima JSON, tekan **Terapkan** dan lihat hasilnya di garis waktu.

## Format naskah versi 1

Salin [naskah contoh](./contoh.json) sebagai templat. Nama pemeran dan properti dapat diganti. Gunakan satu garis waktu dalam detik. Beberapa aba-aba dapat dimulai pada detik yang sama dan dijalankan sesuai urutan di naskah.

| Bagian | Isi |
| --- | --- |
| `versi`, `judul`, `durasi` | Gunakan versi `1`, isi judul, dan tentukan durasi dalam detik. |
| `pemeran` | Daftar nama pemeran. Setiap pemeran punya lokasi `di` dan boleh punya `pose` awal (`berdiri` atau `duduk`) serta `tampilan` seperti `topColor`, `hairStyle`, dan `skin`. |
| `properti` | Daftar nama benda dengan `jenis` dan lokasi `di`. `warna` opsional memakai format `#rrggbb`, dan `skala` opsional memakai angka positif. Pakai objek kosong jika adegan tidak memakai properti tambahan. |
| `titik` | Opsional. Tambahkan nama lokasi sendiri dengan koordinat `[x, y, z]` dalam meter. Sumbu Y adalah ketinggian. |
| `abaAba` | Daftar perintah. Setiap aba-aba punya `detik` dan `aksi`, diikuti data sesuai tabel di bawah. |

Lokasi bawaan mencakup pintu, lorong, papan tulis, area guru, serta kursi, meja, sisi meja untuk tempat pemeran berdiri, dan lantai untuk 20 tempat duduk. Daftar lengkap tersedia di editor. Untuk berjalan, pilih rute lewat lorong atau titik buatan sendiri agar pemeran tidak menembus furnitur. Studio mengikuti titik yang ditulis pada naskah.

### Aba-aba

| Aksi | Data |
| --- | --- |
| `jalan`, `lari` | `siapa`, `lewat` sebagai daftar titik, dan `durasi`. |
| `pose` | `siapa`, `jenis` berupa `duduk` atau `berdiri`, dan lokasi `di` jika berpindah. |
| `hadap`, `tengok` | `siapa` dan `ke` berupa nama pemeran atau titik. `hadap` memutar tubuh. `tengok` hanya memutar kepala dan dapat diakhiri dengan `"ke": null`. |
| `ekspresi` | `siapa` dan `jenis` berupa `netral`, `senang`, `kaget`, `sedih`, `marah`, `kedip`, atau `bicara`. Ekspresi bertahan sampai aba-aba berikutnya. |
| `gestur` | `siapa`, `durasi`, dan `jenis` berupa `lambaikan`, `angkat-tangan`, `tunjuk`, `raih`, `angguk`, `geleng`, `lompat`, `tepuk-tangan`, `baca`, atau `minum`. Lompat memerlukan pose berdiri. Baca menundukkan kepala. Minum mengangkat tangan kanan. Gunakan `pegang` untuk menyiapkan botol. |
| `dialog` | `siapa`, `teks`, dan `durasi`. |
| `pegang` | `siapa` dan `benda`. Tambahkan `durasi` untuk menggerakkan benda ke tangan sebelum melekat. `tangan` memakai `kanan` secara bawaan dan bisa diisi `kiri`. Gabungkan dengan gestur `raih` untuk adegan mengambil. |
| `serahkan` | `siapa` sebagai pemberi, `ke` sebagai penerima, `benda`, `durasi`, dan opsional `tangan` penerima (`kanan` atau `kiri`). Benda yang sama berpindah ke tangan penerima. Awali dengan `pegang`, dekatkan pemeran, dan arahkan mereka sebelum serah terima. |
| `buka-buku`, `tutup-buku` | `benda` yang berjenis `buku` dan `durasi`. Sampul berputar dan tetap dalam posisi terakhir. |
| `tulis` | `siapa`, `benda` berupa `buku` atau `lembar-soal`, `teks` sepanjang maksimal 60 karakter, dan `durasi`. Tangan kanan bergerak dan teks muncul bertahap. Buka buku dan pegangkan pensil terlebih dahulu. Tulisan terbaru menggantikan tulisan sebelumnya pada benda itu. |
| `bagikan` | `siapa`, `benda`, dan daftar `tujuan`. Setiap tujuan berisi rute `lewat`, titik meja `di`, dan `durasi` berjalan. Studio menambah satu detik untuk meletakkan salinan di setiap meja. Tumpukan soal menghasilkan satu lembar per meja. |
| `letak` | `benda`, lokasi `di`, dan `durasi` opsional. |
| `tampil` | `benda` dan `aktif` berupa `true` atau `false`. |
| `pintu`, `gorden` | `buka` berupa `true` atau `false`. Pintu menerima `durasi` opsional. Gorden memerlukan `nomor` dari 1 sampai 4. |
| `kamera` | `shot` berupa `wide`, `medium`, `close-up`, `ikuti`, `dua`, atau `bebas`. Shot medium, close-up, dan ikuti memerlukan `ke` berupa nama pemeran. Shot `dua` memerlukan dua nama pemeran dalam daftar `ke`. Shot bebas memerlukan `posisi` berupa koordinat dan `ke` berupa koordinat, titik, atau nama pemeran. Tambahkan `durasi` untuk transisi halus `fov` untuk sudut pandang, dan `offset` berupa `[x, y, z]` untuk menggeser kamera. |

Jenis properti awal meliputi `tumpukan-soal`, `lembar-soal`, `buku`, `pensil`, `penghapus`, `penggaris`, `spidol`, `penghapus-papan`, `tas`, `botol`, dan `laptop`. Untuk beberapa adegan, letakkan aba-aba pose, properti, dan kamera pada awal segmen yang baru. Viewer memutar seluruh segmen sesuai durasi naskah.

Untuk properti tambahan, rekaman audio dan efek produksi, lihat bagian Studio v2 di bawah.

### Cara menyusun adegan

- Titik tetap yang tersedia: `pintu`, `lorong-belakang`, `lorong-depan`, `depan-kelas`, `depan-meja-guru`, `kursi-guru`, `meja-guru`, dan `papan-tulis`. Gunakan nomor 1–20 untuk `kursi-N`, `meja-N`, `sisi-meja-N`, dan `lantai-N`. Kursi 1–4 berada di baris depan dari kiri ke kanan.
- Jangan pakai aba-aba jalan dan pose yang bertabrakan waktunya pada pemeran yang sama. Aksi baru pada bagian tubuh yang sama dapat menggantikan aksi sebelumnya. Dialog baru menggantikan subtitle sebelumnya. Ekspresi menetap sampai diubah. Dialog membuka dan menutup mulut selama subtitle tampil.
- Mulai dengan `wide` untuk memperlihatkan ruang, pakai `medium` untuk dialog, `close-up` untuk reaksi, `dua` untuk percakapan, `ikuti` untuk mengikuti pemeran dari belakang, dan `bebas` untuk detail seperti tulisan di meja. Tanpa durasi, kamera langsung berpindah. Titik `posisi` kamera dan `offset` menggunakan satuan meter.
- `tengok` membatasi putaran kepala. Gunakan `hadap` jika badan perlu berputar. Gerakan seperti meraih dan menulis berupa pose terprogram. Tempatkan kamera, pemeran, dan properti berdekatan agar sentuhannya terlihat meyakinkan.
- Saat membagikan, hitung akhir aksi sebagai detik mulai ditambah durasi berjalan setiap tujuan dan satu detik untuk tiap meja. Saat menyerahkan, cek bahwa kamera memperlihatkan kedua pemeran dan benda sudah dipegang.
- Jika JSON tidak diterima, baca pesan Studio, koreksi nama atau parameter yang dilaporkan, lalu terapkan lagi. Untuk menyimpan episode terpisah, gunakan **Unduh JSON**.

## Studio v2 — produksi cerita dan horor

Naskah versi 1 tetap bisa dibuka. Untuk fasilitas produksi berikut gunakan `"versi": 2`. Tekan **Cerita Rendra** untuk memuat [contoh lengkap 153 detik](contoh-rendra.json) (20 siswa, Pak Bima, kursi ke-21, foto, suara, dan ending buku misterius). Skema [naskah.schema.json](naskah.schema.json) menerima v1 dan v2; gunakan skema terbaru saat meminta AI menulis episode.

### Properti dan posisi

- Jenis baru: `kursi-lipat` (kursi plastik dengan engsel), `tumpukan-kursi` (troli dengan sampai 30 kursi terlipat), `meja` (meja siswa tambahan), `buku-absen` (buku biru dengan daftar hadir), `pulpen`, dan `foto` (ukuran fisik 3×4 cm). `buku` v2 memiliki halaman yang dapat bergerak. Semua objek adalah mesh 3D, tidak hanya gambar tempel.
- Deklarasi properti tambahan: `aktif` (default true; false berarti tersembunyi sampai `spawn`), `rotasi` dalam derajat `[x,y,z]`, `terlipat` untuk kursi, `jumlah` 1–30 untuk tumpukan. `skala` tetap tersedia. `buku` dan `buku-absen` v2 menggunakan titik di punggung/spine buku, halaman kanan membentang ke +X; foto dan pulpen menggunakan titik tengah bawah. Meja dan kursi memakai titik lantai.
- Deklarasikan lokasi kustom di `titik`, misalnya `"meja-21": [0,0,8.16]`, `"buku-21": [0,0.90,8.16]`. Spawn berarti memunculkan objek yang sudah dideklarasikan; despawn menghilangkannya. Agar seek deterministik, jangan memakai ID benda sebelum dideklarasikan.

| Aksi v2 | Parameter selain `detik`, `aksi` |
| --- | --- |
| `spawn` | `benda`, opsional `di` (lokasi awal/default deklarasi). |
| `despawn` | `benda`. |
| `gerak-benda` | `benda`, `durasi`, satu/lebih `di`, `offset` (meter relatif), `rotasi` (derajat absolut). Objek bergerak bebas tanpa pemeran. |
| `lipat-kursi` | `benda` jenis kursi lipat, `terlipat` boolean, `durasi`. |
| `jumlah-benda` | `benda` tumpukan kursi, `jumlah` 0 sampai jumlah yang dideklarasikan. |
| `isi-absen` | `benda` buku absen, `nama` (1–21 nama unik), opsional `hadir` (nama yang sudah dicentang), `judul`. |
| `centang-absen` | `siapa`, `benda`, `nama` dari daftar, `hadir` boolean, `durasi`. Gerakan menulis dengan tanda merah; pegang pulpen dan hadapkan pemeran terlebih dahulu. |
| `foto` | `benda` jenis foto, `siapa` (nama karakter), opsional `teks` untuk tulisan di latar papan tulis foto. Potret dirender dari avatar yang sama pada detik cue. |
| `tekstur` | `benda` foto/buku/buku absen/lembar soal, `src` (alamat aset pada server sendiri atau URI data gambar PNG/JPEG/WebP). |
| `balik-halaman` | `benda` buku/buku absen, `durasi`, opsional `interval` (0,2–10 detik untuk membalik berulang). Buka buku dahulu. |
| `tulis-papan` | `teks` (maks 500 karakter, newline untuk baris baru), `durasi`, opsional `siapa`, `warna`, `ukuran` 20–150 px. Tulisan muncul bertahap; siapkan spidol dan posisi dekat papan jika ada pemeran. |
| `hapus-papan` | Opsional `siapa`, `durasi` untuk gestur menghapus; permukaan papan dibersihkan pada detik cue. |
| `waktu` | `jam` 0–23, `menit` 0–59, opsional `berjalan` boolean (detik jam mengikuti timeline). |
| `cahaya` | `intensitas` 0–2 relatif pencahayaan asli, opsional `warna`, `exposure` .1–2.5, `durasi` transisi. |
| `goyang` | `nomor` jendela 1–4, `intensitas` 0–2, `durasi`, `warna` opsional. Kain bergoyang dan berhenti setelah durasi. |
| `ubah-tampilan` | `siapa`, `tampilan` (misalnya `{"skin":"#eadbcc"}`) untuk wajah pucat atau perubahan penampilan; ekspresi baru: `takut`, `bingung`, `curiga`. |
| `kamera-efek` | `getar` 0–.3 meter, `blur` 0–1, `fokus` jarak meter/nama pemeran/properti/titik/koordinat, opsional `durasi` peluruhan getar. Blur menggunakan depth-of-field 3D, menetap sampai disetel nol. |
| `audio` | `durasi`, `efek` bawaan **atau** `src` file suara/musik, opsional `volume` 0–1, `loop` boolean. |
| `narasi` | `teks`, `durasi`, opsional `suara` seperti di bawah; tidak menggerakkan mulut pemeran. |

`hadap`, `tengok`, dan shot bebas dapat menargetkan nama properti. Untuk insert shot foto 3×4 cm, letakkan kamera sekitar 5–10 cm dari foto, arahkan ke titik di permukaannya, dan gunakan FOV 35–50. Untuk blur reset: `{"detik": 20, "aksi":"kamera-efek", "getar":0, "blur":0}`.

### Suara dan aset

`dialog` dan `narasi` tetap menampilkan subtitle. Untuk TTS gunakan `"suara": true` atau objek seperti `{"lang":"id-ID","pitch":0.9,"rate":1.05,"volume":0.9,"gaya":"normal"}`. `nama` opsional adalah nama voice yang diberikan browser. Set `pemeran.NAMA.suara` untuk default suara tiap pemeran. `gaya: "bisik"` mengatur volume dan pitch rendah (simulasi, bukan bisikan manusia asli). Voice bergantung perangkat. Untuk rekaman yang bisa seek dan sinkron secara akurat, gunakan `"suara":{"src":"/studio/dialog-bimo.mp3","volume":1}`. TTS tidak dapat melompat ke tengah kalimat: mundur ke awal cue untuk mendengarnya lagi.

Efek suara bawaan: `bel-sekolah`, `langkah-kaki`, `balik-halaman`, `angin`, `kursi-geser`, `pintu`, `detak-jam`. Gunakan `src: "/studio/rendra-underscore.mp3"` untuk musik suspense yang disertakan. Efek memiliki panjang klip alami, pakai `loop: true` untuk berulang selama durasi cue. Track dapat tumpang tindih dengan dialog dan narasi. Tombol **Audio aktif/mati** mengendalikan seluruh track. Audio baru berbunyi setelah **Putar** atau **Mode rekam** (izin autoplay browser).

Untuk aset sendiri, simpan berkas di `public/studio/` sebelum build lalu rujuk `/studio/nama-file.ext`, atau buka **Masukkan aset sendiri**, pilih gambar/audio maksimal 5,5 MB, salin URI, dan tempel sebagai nilai JSON `src`. URI panjang dapat membuat localStorage penuh; unduh naskah untuk menjaga salinannya. Hindari URL server luar. Mode rekam tetap menggunakan screen recorder perangkat; pilih perekaman **audio internal/perangkat** bila tersedia. Pada beberapa perangkat TTS sistem tidak ikut direkam; gunakan track audio rekaman untuk hasil konsisten.

### Pemeriksaan

Jalankan `npm test` untuk uji validasi, replay/restart dengan mesh asli Three.js, dan regresi contoh v1. Jalankan `npm run build` untuk build produksi. Setelah deployment, buka `/?studio`, pilih **Cerita Rendra**, periksa shot di timeline dan klik **Mode rekam**. Periksa kualitas suara Indonesia dan performa GPU pada perangkat tujuan.

Catatan penyutradaraan: dua puluh satu kursi lipat dibawa memakai troli agar masuk akal secara visual. Setelah satu kursi diturunkan, tersisa dua puluh di troli. Bentuk avatar tetap memakai gaya voxel asli iKlass, dan gerak menggunakan rig lama. Naskah mempertahankan ending yang menggantung sesuai cerita sumber.
