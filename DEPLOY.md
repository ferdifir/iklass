# DEPLOY.md: alur rilis iklass

## Model branch

- `dev` — tempat kerja sehari-hari. Boleh commit sesukanya.
- `main` — hanya kode yang siap rilis. Setiap push ke `main` otomatis deploy.
- Remote `deploy` menunjuk ke repo bare di VPS. Hook menolak branch selain `main`.

Alur normal:

```bash
git switch dev
# ...kerja, commit...
git switch main
git merge dev
deploy/push.sh
```

`deploy/push.sh` menjalankan `node --check server.js` dan `npm run build` lalu `git push deploy main`. Tidak ada test suite, jadi build adalah satu-satunya pemeriksaan otomatis.

## Pengembangan lokal

```bash
npm install
npm run dev
```

`npm run dev` menjalankan `server.js` dengan Vite dalam mode middleware di `http://localhost:5173`. HTTP biasa sudah cukup untuk pengembangan lokal; `npm run dev:https` memakai sertifikat lokal dari `scripts/create-local-cert.sh`.

Pemeriksaan sebelum push: `node --check server.js && npm run build`.

## Deploy

Push ke `main` memicu hook di `/srv/iklass/repo.git/hooks/post-receive`:

1. Checkout commit ke `/srv/iklass/releases/<sha>`.
2. `npm ci` + `npm run build`, lalu pastikan `dist/index.html` ada. `node_modules` tidak dihapus karena `ws` dipakai saat runtime.
3. Symlink `current` dipindah secara atomik, layanan `iklass-app` di-restart.
4. Health check `GET /api/lessons` harus mengembalikan array JSON (maks 30 detik).
5. Gagal → symlink dikembalikan ke release sebelumnya dan layanan di-restart.
6. Release lama dipangkas, 5 terakhir disimpan.

Tidak ada migrasi database: skema SQLite dibuat otomatis oleh `SessionStore`.

## Rollback

```bash
deploy/rollback.sh           # satu release sebelum yang aktif
deploy/rollback.sh <sha>     # release tertentu
```

Tidak membangun ulang; hanya memindah symlink dan restart.

## Status

```bash
deploy/status.sh
```

Menampilkan release aktif, hasil `/api/lessons`, keadaan layanan, release tersimpan, dan file database.

## Berkas di server

| Path | Isi |
|---|---|
| `/srv/iklass/repo.git` | repo bare penerima push |
| `/srv/iklass/releases/<sha>` | hasil checkout + build per versi |
| `/srv/iklass/current` | symlink ke release aktif |
| `/srv/iklass/shared/data/classroom.sqlite` | session store SQLite (bertahan lintas deploy) |
| `/srv/iklass/bin/rollback.sh` | helper rollback |
| `/srv/iklass/bin/status.sh` | helper status |
| `/etc/systemd/system/iklass-app.service` | unit systemd |
| `/etc/nginx/sites-available/iklass.ferdifir.my.id` | site nginx |

Aplikasi berjalan sebagai user `iklass` dengan `NODE_ENV=production`, `PORT=5173`, dan `DATABASE_PATH` mengarah ke `shared/data`. nginx mengakhiri TLS memakai Cloudflare Origin Certificate dan mem-proxy HTTP/WebSocket ke `127.0.0.1:5173`.

## Pemasangan pertama di VPS

```bash
scp -P 38954 -r deploy root@109.111.53.58:/tmp/iklass-deploy
ssh -p 38954 root@109.111.53.58 'bash /tmp/iklass-deploy/install-remote.sh'

scp -P 38954 deploy/nginx.conf \
  root@109.111.53.58:/etc/nginx/sites-available/iklass.ferdifir.my.id
ssh -p 38954 root@109.111.53.58 \
  'nginx -t && \
   ln -sfn /etc/nginx/sites-available/iklass.ferdifir.my.id /etc/nginx/sites-enabled/iklass.ferdifir.my.id && \
   nginx -t && systemctl reload nginx'

git remote add deploy ssh://root@109.111.53.58:38954/srv/iklass/repo.git
deploy/push.sh
```

## Yang di luar repo

- **Cloudflare**: SSL/TLS → **Full (strict)**, DNS A `iklass` → `109.111.53.58` dengan proxy ON, Network → WebSockets ON. Pastikan tidak ada Origin Rule yang mengganti skema/port.
- Jika situs membalas 400 "plain HTTP request was sent to HTTPS port" atau 525, cek dulu origin dengan `curl -sk --resolve iklass.ferdifir.my.id:443:109.111.53.58 https://iklass.ferdifir.my.id/api/lessons`. Jangan menambal dengan mengizinkan HTTP di port 443.

## Yang sengaja tidak ikut

- `src/school/` masih WIP di branch `dev` dan tidak ada di `main`.
- Tanpa migrasi database dan tanpa test suite.
- Room, coretan whiteboard, PDF presentasi, dan pose langsung disimpan di memory, jadi hilang saat restart. Deploy saat sepi.
