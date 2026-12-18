# Kameko Foxie — Update sistem booking & reward

## Deploy

Unggah seluruh isi folder ini ke project Netlify, lalu deploy seperti biasa. `netlify.toml` dan dependency `@netlify/blobs` tetap digunakan.

Environment variable:
- `ADMIN_PASSWORD` wajib untuk membuka dashboard admin.
- `RESEND_API_KEY` opsional. Jika tersedia, email notifikasi booking dikirim ke alamat admin. Booking tetap disimpan walaupun email tidak tersedia/gagal.

## Alur booking dan reward

1. Identitas pelanggan memakai `customer_id` UUID dan cookie sesi acak `HttpOnly`; nama pemesan, nama cosplayer, dan nama karakter tidak digunakan untuk menggabungkan pelanggan.
2. Kupon personal unik diterbitkan saat booking pertama berhasil disimpan. Pelanggan yang belum booking belum menerima kupon.
3. Setiap booking client yang berhasil langsung menambahkan satu stamp ke kartu pelanggan. Stamp dapat langsung dilihat dan diunduh dari kartu stamp; tombol **Lihat & unduh bukti stamp** pada bukti booking mengarahkan pelanggan ke kartu tersebut.
4. Kupon ditampilkan dengan animasi stempel. Kupon dapat diunduh sebagai PNG.
5. Ketika admin menekan **Batalkan**, sistem menarik kembali stamp yang terkait dengan tiket tersebut dan menghanguskan kupon aktif pelanggan yang tercatat pada booking itu. Admin melihat animasi kupon menjadi debu. Booking tetap tersimpan dengan status `cancelled` agar riwayat tidak hilang dan slot tersedia kembali.
6. Jika pelanggan booking lagi setelah kuponnya hangus, sistem menerbitkan kode kupon baru. Kode lama tetap tercatat sebagai kode yang sudah hangus.
7. Menandai booking sebagai **Selesai** hanya mengubah status sesi dan tidak memberi stamp kedua. Untuk booking lama yang belum memiliki penanda stamp, penandaan selesai tetap menjalankan kompatibilitas reward lama.

## Dashboard admin

Buka `/admin/jadwal`:
- **Jadwal**: booking client langsung muncul setelah tersimpan. Filter tersedia untuk Mendatang, Selesai, Dibatalkan, dan Semua.
- **Batalkan**: membatalkan booking aktif, menarik stamp, menghanguskan kupon terkait, dan mempertahankan riwayat pembatalan.
- **Pelanggan & Reward**: daftar customer ID, kartu stamp, kupon, status kupon, dan jumlah stamp. Kupon hangus ditandai dan tidak dapat diaktifkan kembali melalui tombol status kupon.
- **Panduan**: materi tutorial dapat ditambah, diedit, atau dihapus melalui editor JSON. `image` menerima URL gambar.
- **Aktivitas**: jenis perangkat, waktu terakhir aktif, dan status tutorial.

Booking aktif harus dibatalkan sebelum dapat dihapus, agar stamp dan kupon tidak tertinggal tanpa catatan booking. Booking yang sudah dibatalkan dapat dihapus setelahnya bila admin memang ingin membersihkan riwayat.

## Pelanggan lama

Pelanggan yang masih memiliki kartu stamp lama dapat membuka bagian **Panduan → Reward milikmu**, lalu menghubungkan kode kartu lama. Kartu yang sudah dimiliki pelanggan lain tidak dapat diklaim ulang.

Identitas pelanggan baru menggunakan cookie sesi acak `HttpOnly`. Jika cookie dihapus atau pelanggan pindah browser/perangkat, sistem tidak dapat memastikan bahwa itu orang yang sama tanpa proses login/claim kartu. Sistem tidak membuat fingerprint perangkat dan tidak menyimpan alamat IP.

## Tutorial

Tutorial memiliki tombol **Previous**, **Next**, **Skip**, dan **Selesai**. Skip menutup tutorial tanpa mencatat bahwa tutorial sudah selesai, sehingga tutorial dapat muncul lagi otomatis pada kunjungan berikutnya. Selesai mencatat status tutorial. Pengguna tetap dapat membuka ulang tutorial dari bagian Panduan. Materi dan URL ilustrasi dapat dikelola admin.

## Catatan validasi

Pengecekan bentrok booking berjalan di server. Perubahan jadwal menggunakan distributed lock dengan conditional write Netlify Blobs. Ini mencegah request aplikasi berjalan bersamaan pada alur normal. Netlify Blobs tetap merupakan penyimpanan objek, bukan database relasional/transaksional; untuk skala transaksi tinggi atau jaminan transaksi lintas beberapa record, migrasikan data booking/reward ke database transaksional.

## Pengujian yang dilakukan

- Pemeriksaan sintaks backend dan JavaScript inline frontend/admin.
- Pemeriksaan ID HTML statis duplikat.
- Pemeriksaan alur stamp saat booking, pembalikan stamp saat pembatalan, kupon hangus, pembebasan slot, dan tombol animasi pembatalan.
- Integritas arsip ZIP.

Belum dilakukan uji end-to-end pada deployment Netlify production atau database production.
