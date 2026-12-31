# Panduan penulisan naskah Studio iKlass

Jalankan iKlass seperti biasa dan pilih **Buka Studio** di lobi. Naskah contoh langsung dimuat. Ubah naskah di panel lalu pilih **Terapkan**, atau buka berkas JSON yang sudah disiapkan. **Unduh JSON** menyimpan naskah yang sedang diedit. Naskah terakhir yang berhasil diterapkan tersimpan di browser. Pakai daftar **Lompat ke aba-aba** atau garis waktu untuk memeriksa shot dan **Awal** untuk mengulang.

Untuk merekam, mulai aplikasi screen recorder lalu pilih **Mode rekam**. Studio mencoba masuk layar penuh, menyembunyikan panel, dan memberi hitung mundur tiga detik. Tekan Escape untuk kembali ke editor. Pada akhir adegan, Studio menahan gambar terakhir dan menampilkan tombol **Kembali ke editor**. Dialog tampil sebagai teks dengan animasi mulut sederhana.

## Berikan panduan ini ke chatbot

Lampirkan panduan ini, [skema JSON versi 1](naskah.schema.json), dan salah satu contoh lengkap ([ujian mendadak](contoh.json) atau [pinjam pensil](contoh-belajar.json)). Lalu salin instruksi berikut dan isi brief episodenya.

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

Pustaka ini mendukung kombinasi aksi yang terdaftar. Model tambahan dan rekaman suara masih memerlukan penambahan ke Studio.

### Cara menyusun adegan

- Titik tetap yang tersedia: `pintu`, `lorong-belakang`, `lorong-depan`, `depan-kelas`, `depan-meja-guru`, `kursi-guru`, `meja-guru`, dan `papan-tulis`. Gunakan nomor 1–20 untuk `kursi-N`, `meja-N`, `sisi-meja-N`, dan `lantai-N`. Kursi 1–4 berada di baris depan dari kiri ke kanan.
- Jangan pakai aba-aba jalan dan pose yang bertabrakan waktunya pada pemeran yang sama. Aksi baru pada bagian tubuh yang sama dapat menggantikan aksi sebelumnya. Dialog baru menggantikan subtitle sebelumnya. Ekspresi menetap sampai diubah. Dialog membuka dan menutup mulut selama subtitle tampil.
- Mulai dengan `wide` untuk memperlihatkan ruang, pakai `medium` untuk dialog, `close-up` untuk reaksi, `dua` untuk percakapan, `ikuti` untuk mengikuti pemeran dari belakang, dan `bebas` untuk detail seperti tulisan di meja. Tanpa durasi, kamera langsung berpindah. Titik `posisi` kamera dan `offset` menggunakan satuan meter.
- `tengok` membatasi putaran kepala. Gunakan `hadap` jika badan perlu berputar. Gerakan seperti meraih dan menulis berupa pose terprogram. Tempatkan kamera, pemeran, dan properti berdekatan agar sentuhannya terlihat meyakinkan.
- Saat membagikan, hitung akhir aksi sebagai detik mulai ditambah durasi berjalan setiap tujuan dan satu detik untuk tiap meja. Saat menyerahkan, cek bahwa kamera memperlihatkan kedua pemeran dan benda sudah dipegang.
- Jika JSON tidak diterima, baca pesan Studio, koreksi nama atau parameter yang dilaporkan, lalu terapkan lagi. Untuk menyimpan episode terpisah, gunakan **Unduh JSON**.
