# Deploy Online Gratis — Layanan Desa

Riset 16 Des 2026. Kesimpulan: kombinasi gratis yang masuk akal adalah
**Render (hosting) + Supabase (database permanen) + subdomain gratis**.

## Kenapa bukan hosting gratis saja?

- Render free web service: gratis tanpa kartu, dapat subdomain
  `layanan-desa.onrender.com` + HTTPS otomatis. Batasnya: tidur setelah
  15 menit tanpa pengunjung (bangun ±1 menit), 750 jam/bulan, dan
  **filesystem tidak permanen** — data di file lokal hilang saat restart.
- Karena itu data disimpan ke **Supabase free** (Postgres, permanen).
  Server sudah mendukungnya lewat env `SUPABASE_URL` dan
  `SUPABASE_SERVICE_KEY`; tanpa env itu server memakai file lokal
  (mode demo di komputer sendiri).

## Domain gratis

Domain TLD gratis (Freenom) sudah mati. Yang masih hidup adalah subdomain:

| Pilihan | Contoh | Catatan |
| --- | --- | --- |
| Bawaan Render | `layanan-desa.onrender.com` | Langsung dapat, HTTPS otomatis — rekomendasi awal |
| is-a.dev | `layanan-desa.is-a.dev` | Gratis selamanya, daftar lewat pull request GitHub, untuk developer |
| eu.org | `layanan-desa.eu.org` | Gratis, persetujuan manual bisa berminggu-minggu |
| DuckDNS | `layanan-desa.duckdns.org` | Untuk IP rumah berubah, kurang cocok jadi merek |

Nanti bila desa punya domain resmi (mis. `.desa.id`), tinggal arahkan
CNAME ke Render; HTTPS diurus Render.

## Langkah deploy (perlu akun pemilik)

1. **GitHub** — buat repo, unggah folder ini (ada `render.yaml`,
   `package.json`, `Dockerfile`, `.gitignore`).
2. **Supabase** — buat project gratis, jalankan SQL:
   ```sql
   create table app_state (id int primary key, data jsonb not null);
   alter table app_state enable row level security;
   ```
   Ambil Project URL dan `service_role` key dari Settings > API.
   Kunci ini rahasia server, jangan dibagikan ke warga.
3. **Render** — New > Blueprint, pilih repo; isi env
   `SUPABASE_URL` dan `SUPABASE_SERVICE_KEY`. Render memberi alamat
   `https://layanan-desa.onrender.com` (nama bisa disesuaikan).
4. Buka alamatnya, masuk akun petugas demo, ganti kata sandi demo
   sebelum dipakai sungguhan, lalu daftarkan warga asli.
5. Aplikasi Android warga diarahkan ke alamat itu (satu konstanta
   konfigurasi di proyek Android).

## Catatan jujur batas gratis

- Pengunjung pertama setelah 15 menit sepi menunggu ±1 menit
  (layar loading aplikasi Android menutupinya dengan sopan).
- Supabase free berhenti sementara bila project tidak aktif lama;
  buka dashboard sesekali atau naik kelas bila sudah produksi.
- Untuk produksi desa sungguhan: pertimbangkan Render Starter
  (±$7/bulan, tidak tidur) + domain resmi desa.
