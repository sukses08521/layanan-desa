# Layanan Desa

Prototipe Windows untuk menguji pengajuan surat dari warga dan loket. Gunakan data fiktif selama uji coba.

## Mulai di komputer

1. Ekstrak ZIP, lalu klik dua kali **Mulai.cmd**. Biarkan jendela server terbuka. Peluncur memakai Node.js dari PATH atau runtime Codex yang tersedia di komputer ini. Di komputer lain gunakan Node.js 22 atau lebih baru.
2. Buka http://localhost:8787 di browser.
3. Masuk sebagai petugas di jendela biasa. Buka jendela InPrivate/Incognito atau profil browser lain untuk akun warga, agar sesi keduanya terpisah.
4. Di halaman masuk, klik **Isi akun petugas** atau **Isi akun warga**, lalu klik **Masuk**.

| Akun | NIK / ID | Kata sandi |
| --- | --- | --- |
| Warga fiktif | 0000000000000001 | WargaDemo2026 |
| Petugas demo | admin | PetugasDemo2026 |

## Uji pengajuan

1. Sebagai warga, pilih Domisili, Usaha, atau Pengantar. Pilih keperluan dan klik **Ajukan surat**.
2. Tunggu pop-up di web petugas yang sedang terbuka, biasanya dalam tiga detik. Klik **Buka**, cek detail pengajuan, lalu simpan hasil verifikasi. Alasan wajib diisi saat menolak.
3. Untuk pengajuan yang disetujui, klik **Pratinjau surat** lalu **Cetak / Simpan PDF**. Pilih printer atau **Simpan sebagai PDF** pada dialog browser. Gunakan A4 dan matikan header/footer browser jika opsi tersebut aktif.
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
