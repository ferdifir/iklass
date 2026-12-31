export const EXPRESSIONS = ['netral', 'senang', 'kaget', 'sedih', 'marah', 'kedip', 'bicara'];
export const POSES = { berdiri: 'idle', duduk: 'sit' };
export const GESTURES = ['lambaikan', 'angkat-tangan', 'tunjuk', 'raih', 'angguk', 'geleng', 'lompat', 'tepuk-tangan', 'baca', 'minum'];
export const PROPS = {
  'tumpukan-soal': [0.34, 0.075, 0.25, '#e1ddc9'],
  'lembar-soal': [0.34, 0.025, 0.25, '#fff9df'],
  buku: [0.34, 0.06, 0.25, '#8b424c'],
  pensil: [0.018, 0.018, 0.19, '#f7b74b'],
  penghapus: [0.07, 0.025, 0.04, '#e3a2a2'],
  penggaris: [0.26, 0.012, 0.04, '#dab16f'],
  spidol: [0.025, 0.025, 0.15, '#394c70'],
  'penghapus-papan': [0.14, 0.04, 0.07, '#55483b'],
  tas: [0.28, 0.36, 0.17, '#3c526b'],
  botol: [0.075, 0.21, 0.075, '#4f92a9'],
  laptop: [0.32, 0.035, 0.24, '#394656'],
};
export const SHOTS = ['wide', 'medium', 'close-up', 'ikuti', 'dua', 'bebas'];

const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
const own = (record, key) => typeof key === 'string' && Object.hasOwn(record, key);

export function readScript(source, marks) {
  const script = JSON.parse(source);
  const require = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  require(isRecord(script) && script.versi === 1, 'Naskah harus memakai versi 1.');
  require(nonempty(script.judul), 'Isi judul naskah.');
  require(Number.isFinite(script.durasi) && script.durasi > 0, 'Durasi naskah harus lebih dari 0 detik.');
  require(isRecord(script.pemeran) && isRecord(script.properti) && Array.isArray(script.abaAba), 'Isi pemeran, properti, dan daftar abaAba.');
  require(script.titik === undefined || isRecord(script.titik), 'titik harus berupa objek.');
  for (const [name, point] of Object.entries(script.titik || {})) {
    require(!own(marks, name) && vector(point), `Titik ${name} harus baru dan berisi [x, y, z].`);
  }
  const points = { ...marks, ...script.titik };
  const actor = name => own(script.pemeran, name);
  const target = name => actor(name) || own(points, name);
  for (const [name, info] of Object.entries(script.pemeran)) {
    require(isRecord(info) && own(points, info.di), `Lokasi pemeran ${name} tidak dikenal.`);
    require(info.pose === undefined || own(POSES, info.pose), `Pose pemeran ${name} tidak dikenal.`);
    require(info.tampilan === undefined || isRecord(info.tampilan), `Tampilan ${name} harus berupa objek.`);
  }
  for (const [name, info] of Object.entries(script.properti)) {
    require(isRecord(info) && own(PROPS, info.jenis) && own(points, info.di), `Jenis atau lokasi properti ${name} tidak dikenal.`);
    require(info.skala === undefined || (Number.isFinite(info.skala) && info.skala > 0), `Skala properti ${name} harus positif.`);
    require(info.warna === undefined || (typeof info.warna === 'string' && /^#[0-9a-f]{6}$/i.test(info.warna)), `Warna properti ${name} harus berupa kode heksadesimal.`);
  }
  const hasProp = cue => own(script.properti, cue.benda);
  const route = cue => actor(cue.siapa) && Array.isArray(cue.lewat) && cue.lewat.length && cue.lewat.every(name => own(points, name)) && cue.durasi > 0;
  const destinations = cue => Array.isArray(cue.tujuan) && cue.tujuan.length && cue.tujuan.every(stop =>
    isRecord(stop) && own(points, stop.di) && Array.isArray(stop.lewat) && stop.lewat.length &&
    stop.lewat.every(name => own(points, name)) && Number.isFinite(stop.durasi) && stop.durasi > 0);
  const checks = {
    jalan: route,
    lari: route,
    pose: cue => actor(cue.siapa) && own(POSES, cue.jenis) && (cue.di === undefined || own(points, cue.di)),
    ekspresi: cue => actor(cue.siapa) && EXPRESSIONS.includes(cue.jenis),
    gestur: cue => actor(cue.siapa) && GESTURES.includes(cue.jenis) && cue.durasi > 0,
    hadap: cue => actor(cue.siapa) && target(cue.ke),
    tengok: cue => actor(cue.siapa) && (cue.ke === null || target(cue.ke)),
    pegang: cue => actor(cue.siapa) && hasProp(cue) &&
      (cue.tangan === undefined || ['kiri', 'kanan'].includes(cue.tangan)),
    'serahkan': cue => actor(cue.siapa) && actor(cue.ke) && cue.siapa !== cue.ke && hasProp(cue) &&
      cue.durasi > 0 && (cue.tangan === undefined || ['kiri', 'kanan'].includes(cue.tangan)),
    'buka-buku': cue => script.properti[cue.benda]?.jenis === 'buku' && hasProp(cue) && cue.durasi > 0,
    'tutup-buku': cue => script.properti[cue.benda]?.jenis === 'buku' && hasProp(cue) && cue.durasi > 0,
    tulis: cue => actor(cue.siapa) && hasProp(cue) && ['buku', 'lembar-soal'].includes(script.properti[cue.benda].jenis) &&
      nonempty(cue.teks) && Array.from(cue.teks).length <= 60 && cue.durasi > 0,
    bagikan: cue => actor(cue.siapa) && hasProp(cue) && destinations(cue),
    letak: cue => hasProp(cue) && own(points, cue.di),
    tampil: cue => hasProp(cue) && typeof cue.aktif === 'boolean',
    pintu: cue => typeof cue.buka === 'boolean',
    gorden: cue => Number.isInteger(cue.nomor) && cue.nomor >= 1 && cue.nomor <= 4 && typeof cue.buka === 'boolean',
    kamera: cue => SHOTS.includes(cue.shot) && (cue.fov === undefined || (Number.isFinite(cue.fov) && cue.fov >= 15 && cue.fov <= 110)) && (
      cue.shot === 'bebas' ? vector(cue.posisi) && (vector(cue.ke) || target(cue.ke)) :
      cue.shot === 'dua' ? Array.isArray(cue.ke) && cue.ke.length === 2 && cue.ke.every(actor) && cue.ke[0] !== cue.ke[1] :
      cue.shot === 'wide' || actor(cue.ke)) &&
      (cue.offset === undefined || vector(cue.offset)),
    dialog: cue => actor(cue.siapa) && nonempty(cue.teks) && cue.durasi > 0,
  };
  script.abaAba.forEach((cue, index) => {
    const label = `Aba-aba ${index + 1}`;
    require(isRecord(cue) && own(checks, cue.aksi), `${label}: aksi tidak dikenal.`);
    const duration = cue.durasi ?? 0;
    require(Number.isFinite(cue.detik) && Number.isFinite(duration) && cue.detik >= 0 && duration >= 0 &&
      cue.detik + duration <= script.durasi, `${label}: waktu harus berada dalam durasi naskah.`);
    require(checks[cue.aksi](cue), `${label}: periksa data untuk aksi "${cue.aksi}".`);
    if (cue.aksi === 'bagikan') {
      require(cue.durasi === undefined, `${label}: isi durasi berjalan pada setiap tujuan.`);
      const end = cue.tujuan.reduce((time, stop) => time + stop.durasi + 1, cue.detik);
      require(end <= script.durasi + 1e-9, `${label}: pembagian melewati akhir naskah.`);
    }
  });
  const cues = script.abaAba.flatMap(cue => {
    if (cue.aksi !== 'bagikan') return [cue];
    const { siapa, benda } = cue;
    let detik = cue.detik;
    return cue.tujuan.flatMap(stop => {
      const start = detik;
      const arrive = start + stop.durasi;
      detik = arrive + 1;
      return [
        { detik: start, aksi: 'jalan', siapa, lewat: stop.lewat, durasi: stop.durasi },
        { detik: arrive, aksi: 'hadap', siapa, ke: stop.di },
        { detik: arrive, aksi: 'gestur', siapa, jenis: 'raih', durasi: 1 },
        { detik: arrive + 0.35, aksi: 'salin-ke-meja', benda, di: stop.di, durasi: 0.45 },
      ];
    });
  });
  return { ...script, points, cues: cues.sort((a, b) => a.detik - b.detik) };
}
