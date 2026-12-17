# Layanan Desa

Prototipe Windows untuk menguji pengajuan surat dari warga dan loket. Gunakan data fiktif selama uji coba.

## Mulai di komputer

1. Ekstrak ZIP, lalu klik dua kali **Mulai.cmd**. Biarkan jendela server terbuka. Peluncur memakai Node.js dari PATH atau runtime Codex yang tersedia di komputer ini. Di komputer lain gunakan Node.js 22 atau lebih baru.
2. Buka http://localhost:8787 di browser.
3. Masuk sebagai petugas di jendela biasa. Buka jendela InPrivate/Incognito atau profil browser lain untuk akun warga, agar sesi keduanya terpisah.
4. Di halaman masuk, ketik NIK/akun dan kata sandi secara manual, lalu klik **Masuk**. (Tombol pengisi akun demo sudah dihapus demi keamanan; segera ganti kata sandi demo lewat menu **Pengaturan**.)

| Akun | NIK / ID | Kata sandi |
| --- | --- | --- |
| Warga fiktif | 0000000000000001 | WargaDemo2026 |
| Petugas demo | admin | PetugasDemo2026 |

## Uji pengajuan

1. Sebagai warga, pilih Domisili, Usaha, atau Pengantar. Pilih keperluan dan klik **Ajukan surat**.
2. Tunggu pop-up di web petugas yang sedang terbuka, biasanya dalam tiga detik. Klik **Buka**, cek detail pengajuan, lalu simpan hasil verifikasi. Alasan wajib diisi saat menolak.
3. Untuk pengajuan yang disetujui, klik **Pratinjau surat** lalu **Cetak / Simpan PDF**. Pilih printer atau **Simpan sebagai PDF** pada dialog browser. Gunakan A4; header/footer aplikasi dan bawaan browser disembunyikan otomatis saat mencetak (kop surat tetap tercetak).
4. Untuk uji loket, klik **Pengajuan loket**, isi NIK contoh atau ketik NIK warga demo, cari warga, dan ajukan layanan. Pengajuan masuk ke antrean yang sama.
5. Menu **Daftarkan warga** membuat akun baru dengan NIK dan kata sandi yang ditetapkan petugas. Data demo tersimpan di folder data yang dibuat saat server dijalankan.

## Uji di HP Android

Di folder aplikasi, buka PowerShell dan jalankan:

```powershell
$env:DESA_HOST = '0.0.0.0'
node server.mjs
```

Jika node belum tersedia di PATH di komputer Codex ini, jalankan Mulai.cmd melalui PowerShell yang sama setelah menetapkan DESA_HOST. Hubungkan HP ke Wi-Fi yang sama dengan komputer, lalu buka alamat Android yang muncul di terminal. Komputer dan server harus terus menyala. Akses bergantung pada pengaturan Wi-Fi dan firewall komputer.

Versi Android saat ini berbentuk web responsif (PWA). Pada HTTP jaringan lokal, Chrome mungkin hanya menawarkan pintasan layar utama. Instalasi PWA penuh dari HP memerlukan akses HTTPS. Pop-up pengajuan tampil saat portal petugas terbuka.

## Templat dan pemindai

Pratinjau surat memakai tiga format contoh A4. Templat resmi dan pemetaan posisi isian akan disesuaikan ketika contoh PDF desa tersedia. Pada loket, kolom NIK dapat diuji dengan input manual atau perangkat yang mengirim NIK seperti ketikan keyboard. Pembacaan cip KTP-el memerlukan integrasi berdasarkan perangkat dan akses yang tersedia.

## Pembaruan desain modern (v2)

- Tampilan baru "balai desa digital": header kaca lengket, hero hijau dengan kontur sawah, kartu statistik, ikon SVG, avatar inisial.
- Antrean pengajuan kini punya pencarian dan saringan status (Semua/Menunggu/Disetujui/Ditolak), waktu relatif ("5 menit lalu"), dan linimasa status di detail pengajuan.
- Halaman masuk: daftar keunggulan layanan dan tombol lihat/sembunyikan kata sandi.
- Keamanan: percobaan masuk gagal dibatasi 10 kali per 10 menit per akun; endpoint `GET /api/health` untuk cek server hidup.
- Semua fitur lama tetap sama: pengajuan warga, loket, daftar warga, verifikasi, pratinjau dan cetak surat A4.


## Pembaruan dua panel + menu desa (v3)

Tampilan kini dua panel: menu navigasi di kiri dan halaman di kanan. Di HP,
warga memakai 3 tab bawah — **Berita Desa** (pengumuman + dashboard),
**Pengajuan** (tombol tengah menonjol untuk mengajukan surat), dan
**Status Pengajuan** — sedangkan petugas membuka menu lewat tombol **Menu**
(drawer geser).

- **Dashboard** — ringkasan pengajuan dan pengumuman terbaru.
- **Layanan Surat** — ajukan surat (warga), pengajuan loket, antrean,
  verifikasi, dan cetak surat (petugas), sama seperti sebelumnya.
- **Profil Desa** — logo, nama, kecamatan/kabupaten, alamat, telepon, email,
  dan nama kepala desa. Petugas mengeditnya di halaman yang sama; kop surat
  cetak otomatis memakai profil ini dengan urutan bertingkat
  `PEMERINTAH KABUPATEN <kabupaten>` / `KECAMATAN <kecamatan>` /
  `DESA <desa>`, lalu alamat dan telepon/email di bawah garis kop. Nama
  boleh ditulis dengan atau tanpa kata Kabupaten/Kecamatan/Desa, tidak akan
  didobelkan; baris kabupaten/kecamatan yang kosong tidak dicetak. Isi nama
  desa asli di sini agar kop tidak lagi bertuliskan Desa Contoh.
- **Pengumuman** — petugas menerbitkan berita desa, himbauan, informasi
  penting, atau pengumuman, boleh dengan gambar dan disematkan di atas.
  Pengumuman langsung muncul di dashboard/Berita Desa warga. Bisa edit/hapus.
- **Data Warga Desa** (khusus petugas) — tabel foto, NIK, nama, TTL, jenis
  kelamin, RT, RW, dusun. Klik judul kolom untuk mengurutkan naik/turun.
  Tab di atas menyaring per dusun, tombol **+ Dusun** menambah dusun baru,
  dan pilihan RT/RW di bawahnya menyaring lebih sempit. Tambah/edit warga
  termasuk foto (dikecilkan otomatis) dan kata sandi akun bila warga perlu
  bisa masuk aplikasi. Warga tidak dapat melihat data warga lain.
- **Kearifan Lokal Desa** — petugas mengelola tulisan + gambar budaya,
  tradisi, dan potensi desa; warga membacanya.
- **Pengaturan** — ganti kata sandi akun sendiri. Petugas juga mengatur
  format nomor surat **per jenis layanan**: tiap layanan (domisili, usaha,
  pengantar) punya format dan kode `{kode}` sendiri yang bisa diubah,
  lengkap dengan contoh hasilnya, misalnya `{urut}/{kode}/{bulanRomawi}/{tahun}`
  menghasilkan `001/SKD/XII/2026` (kode awal: SKD domisili, SKU usaha, SKP
  pengantar). Penanda yang dikenal: `{urut}`, `{kode}`, `{bulanRomawi}`,
  `{bulan}`, `{tahun}`; `{urut}` wajib ada. Nomor urut berjalan global per
  tahun untuk semua layanan, dan nomor lama tetap utuh serta ikut terhitung
  urutannya.
- **Pembaruan aplikasi Android** — aplikasi warga memeriksa
  `GET /api/app-version`; bila `versionCode` di server lebih besar, aplikasi
  mengunduh APK dari `/layanan-desa-warga.apk`. Setiap merilis APK baru:
  taruh berkasnya sebagai `public/layanan-desa-warga.apk`, naikkan
  `versionCode`/`versionName` di `server.mjs`, lalu deploy ulang.

Catatan: gambar (logo, foto warga, gambar pengumuman/kearifan) dikecilkan di
browser lalu disimpan sebagai base64 di database. Jaga jumlah dan ukuran
gambar tetap wajar agar database tidak membengkak; foto warga tidak disalin
ke tiap pengajuan surat.

## Notifikasi, tab HP, dan cetak surat

- Ikon **lonceng** di sebelah tombol **Keluar** (web dan HP) menampilkan
  notifikasi dengan tanda angka yang belum dibaca: warga menerima
  pengumuman desa, kearifan lokal baru, dan perubahan status pengajuannya;
  petugas menerima pengajuan baru yang menunggu verifikasi. Ketuk
  notifikasi untuk membuka halaman terkait, atau **Tandai semua dibaca**.
  Status baca tersimpan di perangkat per akun.
- **Pembaruan aplikasi** muncul sebagai notifikasi, bukan tombol melayang:
  web memeriksa `/api/app-version`; di aplikasi Android, ketukan notifikasi
  memulai pembaruan dari aplikasi, di browser biasa mengunduh APK.
- Di HP warga, ikon **gerigi Pengaturan** di header selalu terlihat, dan
  3 tab bawah (Berita Desa, Pengajuan, Status Pengajuan) menempel tetap
  (freeze) di bawah layar saat konten digulir.
- Cetak surat bersih tanpa header/footer aplikasi maupun browser; kop
  surat bertingkat tetap tercetak.

## Bantuan dan antrian online

- Menu **Bantuan** ada di navigasi petugas dan warga yang terdaftar
  sebagai penerima bantuan. Warga bukan penerima tidak melihat menu ini
  (di HP maupun web) dan server menolak akses datanya.
- Tab jenis bantuan: **Semua Bantuan | PKH | jenis lain | + Bantuan**.
  PKH adalah jenis awal bawaan. Petugas menambah jenis baru lewat
  **+ Bantuan**, dan mengedit tiap jenis lewat **Edit info & antrian**:
  nama, tanggal pengambilan, persyaratan, mekanisme, serta pengaturan
  antrian (jam mulai layanan, durasi per orang dalam menit, kuota).
- Petugas menambah penerima lewat **+ Penerima** (memilih dari Data
  Warga) dan menghapusnya dari tabel penerima (foto, nama, NIK, dusun,
  RT, RW). Ada pencarian penerima/nomor antrian. Menghapus penerima
  membatalkan antrian aktifnya.
- Warga penerima membuka menu/tab **Bantuan** di HP, membaca tanggal
  pengambilan, persyaratan, dan mekanisme, lalu mengetuk **Daftar
  antrian online**. Muncul kartu nomor antrian besar berisi jenis
  bantuan, tanggal, perkiraan jam (jam mulai + (nomor − 1) × durasi),
  dan nama warga. Satu antrian aktif per warga per jenis per tanggal
  pengambilan; mendaftar ulang menampilkan kartu yang sama.
- Warga bisa membatalkan antriannya. Nomor yang batal tidak dipakai
  ulang dan nomor/perkiraan jam warga lain tidak bergeser; mendaftar
  lagi setelah batal mendapat nomor baru paling belakang. Warga yang
  sudah selesai mengambil pada periode itu tidak bisa mendaftar lagi.
  Bila kuota periode itu penuh, pendaftaran ditolak.
- Petugas melihat daftar antrian per jenis bantuan (nomor, nama,
  perkiraan jam, status) dan mengubah status: **Panggil**, **Selesai**,
  **Kembalikan** (ke menunggu), atau **Batal**. Status antrian:
  menunggu, dipanggil, selesai, batal.
- Status terkini tersedia rapi di
  `GET /api/bantuan/queue-status?typeId=<id jenis bantuan>`
  (perlu login petugas/penerima): berisi jenis + tanggal, nomor yang
  sedang dipanggil (`nowServing`), nomor menunggu berikutnya
  (`nextWaiting`), hitungan per status + sisa kuota (`counts`), dan
  daftar antrian periode berjalan (`queues`).

## Layar monitoring + audio pemanggil di kantor

- Buka sebagai **petugas yang sudah login**: dari menu **Bantuan** klik
  **Layar Monitoring** (tombol di atas halaman, atau tombol pada tiap
  jenis bantuan), atau buka langsung alamat `/monitoring` di browser
  TV/monitor kantor. Tanpa login halaman ini mengarahkan ke halaman
  masuk; akun warga ditolak. Data antrian tidak dibuka ke publik.
- Tampilan layar penuh: nama desa, jam berjalan, nomor yang sedang
  dipanggil besar beserta namanya, nomor berikutnya, hitungan
  menunggu/selesai/terdaftar, dan **running text** di bawah berisi
  nomor antrian + nama yang sedang dipanggil, berikutnya, dan yang
  menunggu. Bila ada lebih dari satu jenis bantuan, pilih jenisnya di
  kotak pilihan di atas; halaman memperbarui data tiap 3 detik.
- Klik **Aktifkan suara** sekali setelah halaman dibuka (browser
  mewajibkan interaksi sebelum suara boleh bunyi), lalu klik **Layar
  penuh** bila perlu. Setiap petugas menekan **Panggil** pada antrian
  berikutnya, layar otomatis menyebut dua kali dengan jeda:
  “Nomor Antrian <nomor> atas nama <nama> silahkan menuju ke Petugas
  Pelayanan”. Tombol **Panggil ulang** mengulang panggilan nomor yang
  sedang tampil; volume dan kecepatan suara bisa diatur dengan geseran
  di atas. Suara pemanggil dibuat langsung oleh server setiap ada
  panggilan (suara perempuan Indonesia gaya membaca pengumuman),
  jadi bunyinya sama di semua perangkat dan nama/nomor berapa pun
  langsung terbaca tanpa rekaman per nama. Bila server audio gagal,
  suara bawaan perangkat dipakai agar panggilan tidak hilang.
- Alur di kantor: satu perangkat/TV membuka layar monitoring dan
  mengaktifkan suara, petugas lain (atau perangkat yang sama di tab
  lain) mengelola antrian dari menu **Bantuan** dengan tombol
  **Panggil / Selesai / Kembalikan / Batal**.
- Notifikasi lonceng: warga penerima mendapat info bantuan dan status
  antriannya (termasuk saat nomornya dipanggil); petugas mendapat
  notifikasi pendaftaran antrian baru yang menunggu.

## Notifikasi perangkat HP (APK v8)

- Pengumuman, status pengajuan, info/panggilan antrian bantuan, dan
  pembaruan aplikasi kini juga tampil sebagai **notifikasi sistem
  Android**, bukan hanya lonceng di dalam aplikasi. Ketuk notifikasi
  untuk membuka halaman terkait.
- Tanpa Firebase: aplikasi menjalankan layanan latar kecil yang
  memeriksa kabar baru ke server tiap sekitar 30 detik memakai sesi
  login yang sama. Selama aktif ada notifikasi persisten kecil
  "Layanan Desa aktif" (syarat Android), kabar bisa terlambat sampai
  sekitar 30 detik, dan ada pemakaian baterai/data kecil.
- Saat pertama login aplikasi meminta izin notifikasi (Android 13+).
  Matikan/nyalakan dari menu **Pengaturan > Notifikasi perangkat** di
  aplikasi. Logout menghentikan layanan dan membersihkan notifikasi.
- Notifikasi lama tidak dibanjirkan ulang: pemeriksaan pertama sesudah
  login hanya mencatat kabar yang sudah ada.
