# Deployment Plan - Equipment Loan API (Track C: Serverless)

Langkah deployment dan cleanup. Diagram arsitektur akhir ada di README.md.

## Lingkungan
- Platform: AWS (sandbox Learner Lab)
- Region: us-east-1
- Peran IAM: LabRole (bawaan sandbox, tidak dibuat manual)

## Layanan yang digunakan
| Layanan | Peran | Nama resource |
|---|---|---|
| Lambda Function URL | Endpoint HTTPS | (URL tidak dipublikasikan) |
| AWS Lambda | Routing, validasi, logika CRUD | `equipment-handler` |
| Amazon S3 | Penyimpanan data, satu objek JSON per alat | `equipment-loan-gshn` |
| CloudWatch Logs | Log eksekusi | `/aws/lambda/equipment-handler` |
| IAM (LabRole) | Izin Lambda ke S3 dan CloudWatch | `LabRole` |

## Langkah deployment
1. **S3**
   - Create bucket `equipment-loan-gshn`, region us-east-1.
   - Block Public Access: aktif (bucket privat).
   - Bucket Versioning: **Enable** (dipakai untuk uji pemulihan data).
2. **Lambda**
   - Create function `equipment-handler`, runtime Python 3.12, execution role LabRole.
   - Tempel isi `lambda/lambda_function.py`, lalu klik Deploy.
   - Handler: `lambda_function.lambda_handler`; Timeout: 10 detik.
   - Environment variable:
     - `BUCKET_NAME=equipment-loan-gshn`
     - `API_KEY=<string acak, tidak disimpan di repository>`
3. **Function URL**
   - Configuration → Function URL → Create function URL.
   - Auth type: NONE; Invoke mode: BUFFERED.
   - Akses dibatasi di tingkat aplikasi: setiap request wajib membawa header
     `x-api-key` yang benar.
4. **Pengujian**
   - Lihat docs/evidence/README.md (fungsional, persistensi, keamanan, failure/recovery).

## Cleanup (dilakukan setelah bukti dan video demo selesai)
1. Lambda → Configuration → Function URL → **Delete** (endpoint publik mati).
2. Lambda → **Delete function** `equipment-handler`.
3. S3 → bucket `equipment-loan-gshn` → **Empty** (menghapus semua objek dan versi), lalu **Delete bucket**.
4. CloudWatch → Log groups → hapus `/aws/lambda/equipment-handler`.
5. Verifikasi: daftar Lambda, S3, dan log group sudah kosong.

LabRole adalah bagian dari sandbox dan tidak dihapus.

## Pengelolaan biaya
- Hanya layanan serverless yang menagih sesuai pemakaian (Lambda, S3, CloudWatch).
- Tidak memakai EC2, RDS, NAT Gateway, atau Load Balancer.
- Seluruh resource dibersihkan setelah pengambilan bukti.
  
