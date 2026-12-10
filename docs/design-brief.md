# Design Brief - Equipment Loan API

Tugas Individu Komputasi Awan, Week 12 - Design & AWS Setup
Nama: Gilbert S. H. Nainggolan

Dokumen desain awal (Week 12) dengan catatan implementasi akhir Week 14 (10 Desember 2026). Lihat [README utama](../README.md).

## 1. Use case
Sistem peminjaman alat untuk mencatat alat yang tersedia, siapa yang
meminjam, dan kapan alat harus dikembalikan. Pengguna dapat menambah alat,
melihat daftar dan detail alat, memperbarui status peminjaman, serta
menghapus alat yang tidak dipakai lagi.

## 2. Track yang dipilih
Track C - Serverless: Lambda Function URL + AWS Lambda + Amazon S3.

Alasan pemilihan:
- Data hanya satu entitas tanpa relasi kompleks, sehingga cukup disimpan
  sebagai objek JSON.
- Tidak perlu mengelola server maupun jaringan (VPC).
- Biaya mengikuti pemakaian, sehingga efisien untuk beban kerja kecil.

### Perubahan desain
Rancangan awal memakai API Gateway dan DynamoDB. Kedua layanan itu tidak
tersedia di sandbox AWS yang digunakan, sehingga diganti dengan Lambda
Function URL (endpoint HTTPS) dan S3 (penyimpanan data). Entitas dan
endpoint CRUD tidak berubah.

## 3. Entitas data
Equipment, disimpan sebagai objek JSON di S3 dengan key `equipment/{id}.json`.

| Atribut | Tipe | Keterangan |
|---|---|---|
| id | String | Pengenal unik, contoh: eq-001 (menjadi nama objek) |
| name | String | Nama alat |
| category | String | Kategori alat |
| status | String | available / borrowed |
| borrower | String | Nama peminjam (kosong jika tersedia) |
| borrowed_at | String | Tanggal pinjam |
| due_date | String | Batas tanggal kembali |

## 4. Endpoint CRUD
Function URL hanya satu alamat, sehingga pemilihan operasi dilakukan di
dalam kode Lambda berdasarkan method dan path.

| Operasi | Method | Path | Fungsi |
|---|---|---|---|
| Create | POST | /equipment | Menambah alat baru |
| Read | GET | /equipment, /equipment/{id} | Daftar atau detail alat |
| Update | PUT | /equipment/{id} | Mengubah data atau status pinjam |
| Delete | DELETE | /equipment/{id} | Menghapus alat |

## 5. Arsitektur dan alur data
Client -> Function URL -> Lambda -> S3, dengan log di CloudWatch.
1. Client mengirim request HTTPS ke Function URL.
2. Function URL meneruskan request ke fungsi Lambda.
3. Lambda membaca, menulis, atau menghapus objek JSON di bucket S3.
4. Hasil dikembalikan sebagai JSON ke client.
Diagram akhir: [architecture.png](architecture.png)

## 6. IAM dan keamanan
- Lambda memakai execution role LabRole (bawaan Learner Lab) dengan
  izin ke S3 dan CloudWatch Logs.
- Bucket S3 bersifat privat (Block Public Access aktif); Lambda
  yang mengaksesnya melalui alur aplikasi; identitas IAM berizin juga dapat mengakses bucket.
- Function URL memakai auth type NONE agar dapat diuji dengan curl. Karena
  endpoint dapat dipanggil siapa pun yang mengetahui URL-nya, akses dijaga di
  tingkat aplikasi: setiap request wajib menyertakan header `x-api-key`;
  request tanpa key yang benar ditolak dengan status 401. API key disimpan
  sebagai environment variable Lambda dan tidak ada di repository.
- URL Function URL tidak dipublikasikan di repository.
- Versioning S3 diaktifkan agar objek yang terhapus dapat dipulihkan.
- Tidak ada kredensial di dalam repository.
- Tidak memakai VPC karena seluruh layanan adalah managed service.

## 7. Rencana deployment
Lihat [deployment plan](../deployment/deployment-plan.md).

## 8. Rencana pengujian dan bukti
Pengujian mencakup fungsionalitas CRUD, persistensi data, keamanan (API key,
bucket privat, validasi input), serta skenario kegagalan dan pemulihan.
Screenshot dan output uji disimpan di docs/evidence/.

## 9. Implementasi akhir (Week 14)
Frontend HTML5, CSS3, dan Vanilla JavaScript berjalan lokal melalui Live Server dan menggunakan Fetch API melalui HTTPS. CORS Function URL diaktifkan (origin `*`, header `content-type` dan `x-api-key`). Frontend tidak mengakses S3 langsung.

![Arsitektur akhir](architecture.png)

Smoke test backend 14/14 lulus pada deployment terakhir. Integrasi frontend berhasil; dokumentasi proyek mencatat 9 kategori pengujian manual. Pengujian persistensi dan pemulihan merujuk pada deployment sebelumnya.

CloudWatch Logs mencatat satu eksekusi GET /equipment: Duration 629.65 ms, Billed Duration 1070 ms, Memory Size 128 MB, Max Memory Used 93 MB, Init Duration 440.10 ms (cold start). Ini bukan rata-rata performa sistem.

Bukti: [README Evidence](evidence/README.md) dan [CloudWatch](evidence/cloudwatch-execution-log.png).

Keterbatasan: S3 tidak menyediakan query dan indeks database, autentikasi memakai satu API key bersama, frontend masih lokal, serta belum ada load testing atau throttling khusus.

## 10. Status akhir dan cleanup
Setelah session timeout 10 Desember 2026, pemeriksaan AWS Console oleh mahasiswa menunjukkan S3, Lambda beserta Function URL, dan CloudWatch Logs tidak lagi tersedia pada lingkungan lab saat ini. Kondisi akhir resource terverifikasi berdasarkan pemeriksaan tersebut, bukan penghapusan manual. Mekanisme penghapusan tidak diketahui. LabRole tidak dihapus.

[Video demonstrasi](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing) | [Deployment ulang](../deployment/deployment-plan.md).
