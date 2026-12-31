# Studio iKlass

Jalankan iKlass seperti biasa dan pilih **Buka Studio** di lobi. Naskah contoh langsung dimuat. Ubah naskah di panel lalu pilih **Terapkan**, atau buka berkas JSON yang sudah disiapkan. **Unduh JSON** menyimpan naskah yang sedang diedit. Pakai garis waktu untuk memeriksa shot dan **Awal** untuk mengulang dari kondisi awal.

Untuk merekam, mulai aplikasi screen recorder lalu pilih **Mode rekam**. Studio mencoba masuk layar penuh, menyembunyikan panel, dan memberi hitung mundur tiga detik. Tekan Escape untuk kembali ke editor. Dialog tampil sebagai teks dengan animasi mulut sederhana.

## Format naskah versi 1

Salin [naskah contoh](./contoh.json) sebagai templat. Nama pemeran dan properti dapat diganti. Gunakan satu garis waktu dalam detik. Beberapa aba-aba dapat dimulai pada detik yang sama dan dijalankan sesuai urutan di naskah.

| Bagian | Isi |
| --- | --- |
| `versi`, `judul`, `durasi` | Gunakan versi `1`, isi judul, dan tentukan durasi dalam detik. |
| `pemeran` | Daftar nama pemeran. Setiap pemeran punya lokasi `di` dan boleh punya `pose` awal (`berdiri` atau `duduk`) serta `tampilan` seperti `topColor`, `hairStyle`, dan `skin`. |
| `properti` | Daftar nama benda dengan `jenis` dan lokasi `di`. `warna` opsional memakai format `#rrggbb`, dan `skala` opsional memakai angka positif. Pakai objek kosong jika adegan tidak memakai properti tambahan. |
| `titik` | Opsional. Tambahkan nama lokasi sendiri dengan koordinat `[x, y, z]` dalam meter. Sumbu Y adalah ketinggian. |
| `abaAba` | Daftar perintah. Setiap aba-aba punya `detik` dan `aksi`, diikuti data sesuai tabel di bawah. |

Lokasi bawaan mencakup pintu, lorong, papan tulis, area guru, serta kursi, meja, dan lantai untuk 20 tempat duduk. Daftar lengkap tersedia di editor. Untuk berjalan, pilih rute lewat lorong atau titik buatan sendiri agar pemeran tidak menembus furnitur. Studio mengikuti titik yang ditulis pada naskah.

### Aba-aba

| Aksi | Data |
| --- | --- |
| `jalan`, `lari` | `siapa`, `lewat` sebagai daftar titik, dan `durasi`. |
| `pose` | `siapa`, `jenis` berupa `duduk` atau `berdiri`, dan lokasi `di` jika berpindah. |
| `hadap`, `tengok` | `siapa` dan `ke` berupa nama pemeran atau titik. `hadap` memutar tubuh. `tengok` hanya memutar kepala dan dapat diakhiri dengan `"ke": null`. |
| `ekspresi` | `siapa` dan `jenis` berupa `netral`, `senang`, `kaget`, `sedih`, `marah`, `kedip`, atau `bicara`. Ekspresi bertahan sampai aba-aba berikutnya. |
| `gestur` | `siapa`, `durasi`, dan `jenis` berupa `lambaikan`, `angkat-tangan`, `tunjuk`, `raih`, `angguk`, `geleng`, atau `lompat`. Lompat memerlukan pose berdiri. |
| `dialog` | `siapa`, `teks`, dan `durasi`. |
| `pegang` | `siapa` dan `benda`. Tambahkan `durasi` untuk menggerakkan benda ke tangan kanan sebelum melekat. Gabungkan dengan gestur `raih` untuk adegan mengambil. |
| `letak` | `benda`, lokasi `di`, dan `durasi` opsional. |
| `tampil` | `benda` dan `aktif` berupa `true` atau `false`. |
| `pintu`, `gorden` | `buka` berupa `true` atau `false`. Pintu menerima `durasi` opsional. Gorden memerlukan `nomor` dari 1 sampai 4. |
| `kamera` | `shot` berupa `wide`, `medium`, `close-up`, `ikuti`, atau `bebas`. Shot medium, close-up, dan ikuti memerlukan `ke` berupa nama pemeran. Shot bebas memerlukan `posisi` berupa koordinat dan `ke` berupa koordinat, titik, atau nama pemeran. Tambahkan `durasi` untuk transisi halus dan `fov` untuk sudut pandang. |

Jenis properti awal: `lembar-soal`, `buku`, `pensil`, `penghapus`, `penggaris`, `spidol`, `penghapus-papan`, `tas`, `botol`, dan `laptop`. Untuk beberapa adegan, letakkan aba-aba pose, properti, dan kamera pada awal segmen yang baru. Viewer memutar seluruh segmen sesuai durasi naskah.

Pustaka ini mendukung kombinasi aksi yang terdaftar. Model baru, animasi seperti tangan kiri atau menulis, dan rekaman suara memerlukan penambahan ke Studio.
