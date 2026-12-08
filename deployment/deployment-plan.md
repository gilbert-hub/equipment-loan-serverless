# Deployment Plan - Equipment Loan API (Track C: Serverless)

Langkah deployment, pengujian, dan cleanup. Diagram arsitektur akhir ada di
[README.md](../README.md).

## Lingkungan
- Platform: sandbox AWS Academy (tanpa sistem kredit; sesi dibatasi 180 menit)
- Region: us-east-1
- Peran IAM: `LabRole` (bawaan sandbox, tidak dibuat manual)

Resource sandbox bersifat sementara dan dapat hilang saat sesi direset, sehingga seluruh
langkah di bawah dapat diulang dari awal dengan kode di repository ini.

## Layanan yang digunakan
| Layanan | Peran | Nama resource |
|---|---|---|
| Lambda Function URL | Endpoint HTTPS | (URL tidak dipublikasikan) |
| AWS Lambda | Routing, validasi, logika CRUD | `equipment-handler` |
| Amazon S3 | Penyimpanan data, satu objek JSON per alat | `equipment-loan-gshn` |
| CloudWatch Logs | Log eksekusi | `/aws/lambda/equipment-handler` |
| IAM (LabRole) | Izin Lambda ke S3 dan CloudWatch | `LabRole` |

## Langkah deployment

### 1. S3
1. Create bucket `equipment-loan-gshn`, region us-east-1.
2. Block Public Access: biarkan aktif (bucket privat).
3. Properties → Bucket Versioning → **Enable** (dipakai untuk uji pemulihan data).

### 2. Lambda
1. Create function `equipment-handler`, runtime Python 3.12, arsitektur x86_64.
2. Aktifkan **Peran pelaksanaan kustom** dan pilih peran yang sudah ada: `LabRole`
   (pembuatan peran baru biasanya ditolak di sandbox).
3. Environment variable (contoh di [config.example.env](config.example.env)):
   - `BUCKET_NAME=equipment-loan-gshn`
   - `API_KEY=<string acak, tidak disimpan di repository>`

   Tambahkan variabel **sebelum** menempel kode agar fungsi tidak sempat menolak semua request.
4. Configuration → General configuration → Timeout: **10 detik**.
5. Tempel isi `lambda/lambda_function.py`, lalu klik **Deploy**.
   Handler: `lambda_function.lambda_handler`.

### 3. Function URL
1. Configuration → Function URL → Create function URL.
2. Auth type: `NONE`; Invoke mode: `BUFFERED`; CORS tidak diaktifkan.
3. Pastikan kebijakan berbasis sumber daya (Configuration → Permissions → Resource-based
   policy statements) memuat dua pernyataan. Tanpa keduanya, request dari luar ditolak `403`
   dan konsol menampilkan banner peringatan:
   - `lambda:InvokeFunctionUrl` untuk principal `*` dengan kondisi
     `lambda:FunctionUrlAuthType = NONE`
   - `lambda:InvokeFunction` untuk principal `*` dengan kondisi
     `lambda:InvokedViaFunctionUrl = true`
   
   Bila belum ada: Add permissions → **Function URL** → auth type `NONE`.
4. Akses dibatasi di tingkat aplikasi: setiap request wajib membawa header `x-api-key`
   yang benar.

### 4. Pengujian
```bash
export API_URL="<FUNCTION_URL>"   # tanpa garis miring di akhir
export API_KEY="<API_KEY>"
bash tests/smoke_test.sh
```
Hasil yang diharapkan: 14 lulus, 0 gagal. Pengujian persistensi, keamanan, dan
pemulihan serta screenshot-nya ada di [docs/evidence/README.md](../docs/evidence/README.md).

## Pemecahan masalah singkat
| Gejala | Kemungkinan penyebab | Tindakan |
|---|---|---|
| `401` pada semua request | `API_KEY` belum diatur atau header salah | Periksa environment variable dan header `x-api-key` |
| `403` dari Function URL | Kebijakan berbasis sumber daya belum lengkap | Tambahkan izin Function URL (langkah 3) |
| `500` | `BUCKET_NAME` salah atau izin S3 kurang | Periksa environment variable dan log CloudWatch |
| Timeout | Batas waktu terlalu kecil | Atur timeout 10 detik |

## Cleanup
Dilakukan **setelah** bukti pengujian dan video demo selesai:
1. Lambda → Configuration → Function URL → **Delete** (endpoint publik mati).
2. **Delete function** `equipment-handler`.
3. S3 → bucket `equipment-loan-gshn` → **Empty** (menghapus semua objek, versi, dan penanda hapus),
   lalu **Delete bucket**. Penghapusan objek satu per satu tidak cukup karena Versioning aktif.
4. CloudWatch → Log groups → hapus `/aws/lambda/equipment-handler`.
5. Verifikasi bahwa daftar Lambda, bucket S3, dan log group sudah kosong.

`LabRole` adalah bagian dari sandbox dan tidak dihapus. Fungsi lain yang namanya berawalan
ID lab (dibuat otomatis oleh sistem lab) bukan milik proyek ini dan tidak boleh diubah.

## Pengelolaan biaya
- Hanya layanan serverless yang menagih sesuai pemakaian (Lambda, S3, CloudWatch).
- Tidak memakai EC2, RDS, NAT Gateway, atau Load Balancer.
- Seluruh resource dibersihkan setelah pengambilan bukti.
