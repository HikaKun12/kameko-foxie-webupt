# Kameko Foxie — Update multi-halaman, identitas pelanggan, dan reward

## Deploy

Unggah seluruh isi folder ini ke project Netlify, lalu deploy seperti biasa. `netlify.toml` dan dependency `@netlify/blobs` tetap digunakan.

Environment variable:
- `ADMIN_PASSWORD` wajib untuk dashboard admin. Nilai ini juga menjadi fallback untuk penandatanganan kode tiket.
- `TICKET_SECRET` sangat disarankan: secret acak panjang khusus untuk tanda tangan tiket. Jika tidak diatur, sistem memakai `ADMIN_PASSWORD`.
- `RESEND_API_KEY` opsional. Jika tersedia, email notifikasi booking dikirim ke alamat admin. Booking tetap disimpan walaupun email tidak tersedia/gagal.

## Struktur halaman publik

Navigasi sekarang memakai URL terpisah dan hanya menampilkan konten halaman yang dipilih:
- `/portfolio`
- `/paket`
- `/jadwal`
- `/aturan`
- `/booking`
- `/panduan`

Setiap halaman tetap memakai header navigasi yang sama. Hero dan tombol booking melayang hanya tampil di halaman Portofolio agar halaman lain tetap fokus dan bersih.

## Identitas pelanggan tanpa data pribadi

1. Tidak ada login berbasis perangkat, cookie pelanggan, PIN, OTP, nomor WhatsApp, atau email.
2. Setiap booking baru tanpa kode kupon membuat `customer_id` baru di backend. Jadi dua orang yang memakai satu HP tidak otomatis berbagi kartu stamp/kupon.
3. Pelanggan yang ingin melanjutkan identitas reward lama memasukkan kode kupon pribadi pada form booking. Backend mencari pemilik kode tersebut dan menghubungkan booking ke customer yang sama.
4. Di halaman `/panduan`, pelanggan dapat memasukkan kode kupon untuk melihat kembali stamp dan kartu reward dari perangkat lain.
5. Kode kupon adalah bearer key: siapa pun yang mengetahui kode tersebut dapat membuka reward terkait. Pelanggan harus menyimpannya sendiri dan tidak membagikannya sembarangan.
6. Kode kupon lama yang masih aktif tetap dapat dipakai. Kupon yang telah hangus karena pembatalan tidak dapat dipakai untuk memulihkan reward.
7. Kode kupon baru memakai 16 karakter heksadesimal setelah awalan `KF-` untuk mengurangi risiko ditebak.

## Alur booking dan reward

1. Kupon personal unik diterbitkan saat booking pertama berhasil disimpan. Pelanggan yang belum booking belum menerima kupon.
2. Setiap booking client yang berhasil langsung menambahkan satu stamp ke kartu pelanggan. Stamp dapat langsung dilihat dan diunduh dari kartu stamp.
3. Setelah booking berhasil, kupon muncul sebagai fly-through overlay di tengah layar dengan latar belakang blur. Pelanggan dapat mengunduh kupon atau menutup overlay.
4. Ketika admin menekan **Batalkan**, sistem menarik kembali stamp yang terkait dengan tiket tersebut dan menghanguskan kupon aktif pelanggan yang tercatat pada booking itu. Admin melihat animasi kupon menjadi debu. Booking tetap tersimpan dengan status `cancelled` agar riwayat tidak hilang dan slot tersedia kembali.
5. Jika pelanggan booking lagi setelah kuponnya hangus, pelanggan dapat membuat identitas reward baru dengan tidak memasukkan kode lama.
6. Menandai booking sebagai **Selesai** hanya mengubah status sesi dan tidak memberi stamp kedua. Untuk booking lama yang belum memiliki penanda stamp, penandaan selesai tetap menjalankan kompatibilitas reward lama.

## Form booking

- Isian form tidak disimpan ke `localStorage`.
- Form di-reset saat halaman dimuat dan saat halaman dipulihkan dari browser history, sehingga data pengguna sebelumnya tidak tertinggal.
- Kolom kode kupon bersifat opsional. Kosongkan untuk identitas baru; isi kode lama untuk melanjutkan reward.

## Kode tiket

Kode tiket baru dibuat melalui endpoint server dan diberi tanda tangan HMAC. `TICKET_SECRET` disarankan agar rahasia penandatanganan tiket terpisah dari password admin. Kode tiket format lama tanpa tanda tangan tidak dapat dikirim ulang; buat tiket baru dari halaman booking.

## Dashboard admin

Buka `/admin/jadwal`:
- **Jadwal**: booking client langsung muncul setelah tersimpan. Filter tersedia untuk Mendatang, Selesai, Dibatalkan, dan Semua.
- **Batalkan**: membatalkan booking aktif, menarik stamp, menghanguskan kupon terkait, dan mempertahankan riwayat pembatalan.
- **Pelanggan & Reward**: daftar customer ID, kartu stamp, kupon, status kupon, dan jumlah stamp. Kupon hangus ditandai dan tidak dapat diaktifkan kembali melalui tombol status kupon.
- **Panduan**: materi tutorial dapat ditambah, diedit, atau dihapus melalui editor JSON. `image` menerima URL gambar.
- **Aktivitas**: jenis perangkat dan waktu terakhir booking/reward digunakan.

Booking aktif harus dibatalkan sebelum dapat dihapus, agar stamp dan kupon tidak tertinggal tanpa catatan booking. Booking yang sudah dibatalkan dapat dihapus setelahnya bila admin memang ingin membersihkan riwayat.

## Tutorial

Tutorial memiliki tombol **Previous**, **Next**, **Skip**, dan **Selesai**. Pengguna dapat membuka tutorial dari halaman Panduan. Materi dan URL ilustrasi dapat dikelola admin.

## Catatan validasi

Pengecekan bentrok booking berjalan di server. Perubahan jadwal menggunakan distributed lock dengan conditional write Netlify Blobs. Ini mencegah request aplikasi berjalan bersamaan pada alur normal. Netlify Blobs tetap merupakan penyimpanan objek, bukan database relasional/transaksional; untuk skala transaksi tinggi atau jaminan transaksi lintas beberapa record, migrasikan data booking/reward ke database transaksional.

## Pengujian yang dilakukan

- Pemeriksaan sintaks backend dan JavaScript inline frontend/admin.
- Pemeriksaan ID HTML statis duplikat dan referensi elemen frontend.
- Pemeriksaan alur kode kupon untuk pemulihan identitas, pembentukan customer baru tanpa cookie, dan validasi kupon hangus.
- Pemeriksaan endpoint tanda tangan tiket dan verifikasi tanda tangan di endpoint booking.
- Pemeriksaan navigasi enam halaman, reset form, serta overlay kupon.
- Pemeriksaan alur stamp saat booking, pembalikan stamp saat pembatalan, kupon hangus, pembebasan slot, dan tombol animasi pembatalan.
- Integritas arsip ZIP.

Belum dilakukan uji end-to-end pada deployment Netlify production atau data Blobs production. Sebelum rilis, lakukan tes staging untuk booking baru, booking dengan kupon lama, pemulihan reward di browser lain, dan pembatalan admin.
