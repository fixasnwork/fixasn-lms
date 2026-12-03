# SKB dan detail paket — keputusan implementasi

## Penamaan

Nama model, tabel, field, variabel, hook, dan endpoint baru menggunakan bahasa Inggris.
Label, petunjuk, dan pesan yang ditampilkan di web tetap bahasa Indonesia.
Jabatan direpresentasikan sebagai `Position`, tabel `positions`, dan field `positionId`.

## Tryout

- SKD dan SKB memakai sistem tryout, akses paket, autosave, resume, dan pembahasan yang sama.
- `Tryout.type` berisi `SKD` atau `SKB`; data lama default SKD.
- Satu tryout SKB wajib memiliki satu position. SKD tidak memiliki position.
- Admin mengatur durasi (mengikuti batas sistem 1–300 menit) dan jumlah soal dengan menambah/melepas soal.
- Tryout tanpa soal belum bisa dimulai. Attempt dengan snapshot tetap dapat dilanjutkan meskipun soal sumber dilepas.
- Tampilan peserta SKB tidak dikelompokkan ke TWK/TIU/TKP. Nilai internal `category: SKB` berarti tanpa kategori SKD.
- Tahap awal hasil SKB cukup skor total dan pembahasan. Rapor analitis dan ranking SKB ditunda.
- Attempt SKB tidak ikut agregasi ranking global SKD atau rata-rata kategori dashboard SKD.

## Positions

- Admin dapat menambah, mengubah nama, mengaktifkan, dan menonaktifkan position.
- Position nonaktif tidak dapat dipilih pada tryout baru; relasi tryout lama tetap dipertahankan.
- Satu soal boleh memiliki beberapa position melalui `QuestionPosition` / `questionPositions`.
- Position pada soal merupakan label pencarian opsional, bukan pembatas akses atau pemilihan soal.

## Bank soal bersama

- Soal disimpan sekali dan dapat digunakan pada banyak tryout, termasuk lintas SKD/SKB dan position.
- Penanda `usages` dapat berisi SKD, SKB, atau keduanya. Default soal lama SKD.
- Filter bank: penggunaan SKD/SKB, kategori SKD, position, topik, dan pencarian isi soal.
- Pemilih soal otomatis mengikuti tipe dan position tryout, tetapi admin dapat membuka semua soal.
- Soal yang digunakan untuk SKD wajib memiliki kategori TWK/TIU/TKP.
- Satu topik opsional per soal; topik umum SKB dapat digunakan lintas position dan kategori.
- Perubahan teks, opsi, kunci, gambar, topik, dan pembahasan berlaku untuk semua tryout yang memakai soal.
- Admin mendapat konfirmasi sebelum mengedit isi bersama. Menghapus soal dari tryout hanya melepas relasinya.
- Soal TKP tanpa kunci harus dilengkapi kuncinya sebelum dipakai di SKB.

## Bobot dan validasi

- Lima opsi A–E, setiap opsi wajib berisi teks atau gambar.
- Soal wajib berisi teks atau gambar; topik dan position boleh kosong.
- TWK/TIU/SKB wajib memiliki satu kunci valid. TKP khusus SKD dapat dinilai tanpa satu kunci.
- Default SKB: kunci bernilai 5; opsi lain 0; tidak dijawab 0.
- Admin dapat mengubah bobot setiap opsi menjadi bilangan bulat nonnegatif.
- `TryoutQuestion.optionWeights` menyimpan bobot A–E per tryout, terpisah dari isi soal bersama.
- Mengambil soal SKD untuk SKB menggunakan bobot awal SKB. Mengedit bobot di satu tryout tidak mengubah bobot tryout lain.
- Mengganti kunci mengikuti nilai default jika bobot belum dikustomisasi; bobot khusus dipertahankan.
- Validasi dilakukan pada form dan endpoint simpan/edit. Skor final dihitung server dari jawaban dan versi soal.
- Jawaban dan skor attempt yang selesai tidak dapat diubah oleh autosave terlambat atau submit ulang.

## Riwayat dan snapshot

- Semua attempt baru SKD/SKB menyimpan snapshot saat dibuat: metadata/durasi tryout, position, urutan soal, teks, gambar, opsi, kunci, topik, bobot, dan pembahasan.
- Resume dan pembahasan memakai snapshot yang sama; edit admin berlaku untuk attempt baru.
- Attempt lama tanpa snapshot tetap memakai soal terbaru, dengan skor tersimpan tetap dipertahankan.
- Versi asli attempt lama tidak dapat dipulihkan karena sebelumnya tidak disimpan.
- Gambar snapshot merujuk URL aset yang sama; aset yang sudah dipakai harus tetap tersedia di penyimpanan.

## Paket

- Satu paket dapat berisi SKD dan SKB dari beberapa position.
- Detail paket dapat dibuka sebelum/sesudah pembelian melalui kartu paket di landing dan halaman Beli Paket.
- Paket dengan akses aktif tetap tampil di halaman Beli Paket walaupun periode penjualannya sudah berakhir.
- Dua tab: Informasi Paket (deskripsi, masa akses, benefit) dan Daftar Tryout (tipe, position, jumlah soal, durasi).
- Admin dapat menambah, mengedit, menghapus, dan mengurutkan benefit.
- Daftar kosong dan kegagalan memuat memiliki pesan yang jelas.
- Daftar detail hanya menampilkan metadata; memulai tryout tetap membutuhkan akses paket yang aktif.

## Aktivasi dan verifikasi

- Tindak lanjut audit Desember 2026: form bersama Bank Soal/Tryout mendukung beberapa label jabatan dan pilihan SKD + SKB; soal bersama tetap memiliki kategori SKD yang valid. Selector jabatan tryout tetap satu pilihan.
- Topik umum SKB dapat dipilih dari kategori SKD dan dipertahankan saat kategori/tipe berubah selama masih kompatibel. TKP lama tanpa kunci wajib dilengkapi kuncinya ketika menambahkan penggunaan SKB.
- Jalur POST pembuatan attempt memeriksa ulang snapshot setelah lock di dalam transaksi, sehingga pelepasan soal terakhir setelah pembacaan awal ditolak dengan HTTP 409 tanpa membuat attempt.

- Migrasi disiapkan di `prisma/migrations/20261130000000_skb_shared_bank/migration.sql`.
- Migrasi harus diterapkan sebelum kode ini dijalankan terhadap database yang lama. Migrasi belum dijalankan.
- Prisma Client lokal sudah digenerasikan; ini tidak menerapkan perubahan ke database.
- Validasi schema Prisma, lint pada file yang berubah, dan pemeriksaan whitespace diff berhasil.
- Tes disiapkan/disesuaikan untuk validasi, snapshot, scoring, dan alur attempt; belum dieksekusi sesuai instruksi repo.
- Pemeriksaan TypeScript seluruh repo masih melaporkan masalah pada fixture/mock tes video yang tidak diubah dalam pekerjaan ini.
