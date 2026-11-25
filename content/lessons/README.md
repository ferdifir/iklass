# Menambah materi buku

Satu file `.lesson.json` berisi satu pelajaran. Katalog membaca file dari folder ini setiap kali buku dibuka; tidak perlu menambahkan pelajaran ke daftar di kode.

## Nama file

Gunakan nomor urut dua digit atau lebih, slug huruf kecil, lalu akhiran `.lesson.json`:

```text
13-geografi.lesson.json
```

Nomor di awal nama file menentukan urutan di katalog. `id` di dalam isi file harus unik dan tidak harus sama dengan nama file.

## Isi file

Lihat aturan lengkap di [`lesson.schema.json`](lesson.schema.json). Field utama:

- `id`, `subject`, `status`, `accent`, `title`, `summary`, `objective`
- `lesson.explanation`, `lesson.exampleLabel`, `lesson.example`
- `concepts`: daftar `label` dan `text`
- `activity`: latihan dengan tipe `choice`, `classify`, `sequence`, `matching`, atau `compose`

`explanation` dan `example` boleh berisi beberapa paragraf; pisahkan dengan dua baris baru (`\n\n`). Nilai `accent` harus salah satu dari `sage`, `terracotta`, `coral`, `ochre`, `blue`, `green`, `rose`, `violet`, atau `ink`.

Contoh file lengkap:

```json
{
  "id": "geografi",
  "subject": "Geografi",
  "status": "Wajib",
  "accent": "sage",
  "title": "Membaca peta lingkungan",
  "summary": "Mengenali simbol, arah, dan jarak pada peta sederhana.",
  "objective": "Menjelaskan informasi yang dapat dibaca dari peta lingkungan.",
  "lesson": {
    "explanation": "Peta menggambarkan suatu tempat dari atas dengan ukuran yang diperkecil.\n\nJudul, legenda, arah, dan skala membantu pembaca memahami informasi di dalamnya.",
    "exampleLabel": "Contoh · peta sekolah",
    "example": "Simbol kotak dapat menandai ruang kelas jika legenda menjelaskan arti simbol itu.\n\nArah utara membantu membandingkan letak ruang kelas dengan perpustakaan."
  },
  "concepts": [
    { "label": "Legenda", "text": "Legenda menjelaskan arti simbol pada peta." },
    { "label": "Arah", "text": "Penunjuk arah membantu menjelaskan posisi suatu tempat." }
  ],
  "activity": {
    "type": "choice",
    "prompt": "Bagian peta mana yang menjelaskan arti simbol?",
    "options": [
      { "id": "legend", "label": "Legenda" },
      { "id": "title", "label": "Judul" }
    ],
    "answer": "legend",
    "success": "Benar. Legenda menerangkan simbol yang digunakan pada peta.",
    "retry": "Cari bagian peta yang menerangkan arti simbol."
  }
}
```

Saat katalog dibuka, server memeriksa JSON dan field yang diperlukan. Kalau ada file yang tidak valid atau `id` duplikat, katalog menampilkan nama file dan masalahnya agar mudah diperbaiki. Untuk versi yang dideploy, sertakan file materi baru di folder ini saat deployment.
