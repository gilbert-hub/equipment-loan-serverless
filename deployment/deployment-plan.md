# Deployment Plan - Equipment Loan System (Track C: Serverless)

Langkah deployment, integrasi frontend, pengujian, dan cleanup.
Diagram arsitektur akhir ada di [README.md](../README.md).

## Lingkungan

- Platform: sandbox AWS Academy (sesi dibatasi 180 menit)
- Region: us-east-1
- Peran IAM: `LabRole` (bawaan sandbox, tidak dibuat manual)
- Frontend: HTML, CSS, dan Vanilla JavaScript
- Local Web Server: VS Code Live Server

Resource sandbox bersifat sementara dan dapat hilang saat sesi direset,
sehingga seluruh langkah di bawah dapat diulang dari awal dengan kode
di repository ini.

## Layanan yang digunakan

| Layanan | Peran | Nama resource |
|---|---|---|
| Web Frontend | Antarmuka pengelolaan inventaris | `frontend/` |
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
4. Configuration → General configuration → Timeout: **10 detik**.
5. Tempel isi `lambda/lambda_function.py`, lalu klik **Deploy**.
   Handler: `lambda_function.lambda_handler`.

### 3. Function URL

1. Configuration → Function URL → Create function URL.
2. Auth type: `NONE`; Invoke mode: `BUFFERED`.
3. Pastikan kebijakan berbasis sumber daya (Configuration → Permissions →
   Resource-based policy statements) memuat dua pernyataan:
   - `lambda:InvokeFunctionUrl` untuk principal `*` dengan kondisi
     `lambda:FunctionUrlAuthType = NONE`.
   - `lambda:InvokeFunction` untuk principal `*` dengan kondisi
     `lambda:InvokedViaFunctionUrl = true`.

   Tanpa kedua izin tersebut, request dari luar dapat ditolak dengan HTTP 403.

   Bila belum ada: Add permissions → **Function URL** → auth type `NONE`.

4. Akses dibatasi di tingkat aplikasi: setiap request API wajib membawa
   header `x-api-key` yang benar.

### 4. Konfigurasi CORS

Aktifkan Cross-Origin Resource Sharing (CORS) pada Lambda Function URL
agar frontend lokal dapat berkomunikasi dengan backend AWS melalui browser.

Configuration → Function URL → Edit → Configure cross-origin resource sharing.

Gunakan konfigurasi berikut:

| Parameter | Nilai |
|---|---|
| CORS | Enabled |
| Allow Origins | `*` |
| Allow Headers | `content-type`, `x-api-key` |
| Allow Methods | GET, POST, PUT, PATCH, DELETE |
| Allow Credentials | Disabled |
| Max Age | 3600 detik |

Klik **Save** untuk menyimpan konfigurasi.

Method PATCH diizinkan dalam konfigurasi CORS, tetapi tidak diimplementasikan
pada backend. Operasi pembaruan data menggunakan PUT.

CORS tidak menggantikan autentikasi API key. Autentikasi tetap dilakukan
oleh kode AWS Lambda.

Penggunaan wildcard origin merupakan konfigurasi untuk prototipe akademik.
Pada lingkungan produksi, origin sebaiknya dibatasi pada domain frontend.

### 5. Pengujian Backend

Jalankan perintah berikut melalui Git Bash dari root repository:

```bash
export API_URL="<FUNCTION_URL>"
export API_KEY="<API_KEY>"
bash tests/smoke_test.sh
```

Function URL dimasukkan tanpa garis miring di bagian akhir.

Hasil yang diharapkan: 14 lulus, 0 gagal.

Pengujian mencakup:

- Create, Read, Update, dan Delete.
- Autentikasi API key.
- Validasi input.
- Penanganan data duplikat.
- Penanganan data yang tidak ditemukan.

Pengujian persistensi, keamanan, dan pemulihan serta screenshot-nya
tersedia pada [docs/evidence/README.md](../docs/evidence/README.md).

### 6. Menjalankan Web Frontend

Frontend menggunakan HTML, CSS, dan JavaScript murni tanpa framework,
npm, maupun proses build.

1. Pastikan AWS Lambda dan Amazon S3 masih aktif.
2. Buka repository menggunakan Visual Studio Code.
3. Instal ekstensi Live Server apabila belum tersedia.
4. Buka file `frontend/index.html`.
5. Klik kanan dan pilih **Open with Live Server**.
6. Masukkan Lambda Function URL dan API key pada API Configuration.
7. Klik **Connect to AWS**.
8. Pastikan indikator koneksi menampilkan **Connected to AWS**.

Contoh alamat frontend lokal:

```text
http://127.0.0.1:5500/frontend/index.html
```

Frontend berjalan secara lokal, sedangkan backend dan penyimpanan data
berjalan pada AWS.

Frontend tidak mengakses Amazon S3 secara langsung. Seluruh operasi
penyimpanan dilakukan melalui AWS Lambda.

### 7. Pengujian Frontend

Lakukan pengujian manual melalui browser.

| No. | Pengujian | Hasil yang diharapkan |
|---|---|---|
| 1 | Connect to AWS | Koneksi berhasil |
| 2 | Read Equipment | Data inventaris ditampilkan |
| 3 | Add Equipment | Data baru berhasil ditambahkan |
| 4 | Edit Equipment | Informasi alat berhasil diperbarui |
| 5 | Borrow Equipment | Status berubah menjadi borrowed |
| 6 | Return Equipment | Status berubah menjadi available |
| 7 | Delete Equipment | Data berhasil dihapus |
| 8 | Search & Filter | Data ditampilkan sesuai pencarian dan filter |
| 9 | Refresh | Data terbaru dimuat kembali dari AWS |

Dashboard menampilkan total alat, jumlah alat tersedia, dan jumlah alat
dipinjam berdasarkan data yang diterima dari backend.

## Keamanan

- API key disimpan pada environment variable AWS Lambda.
- Kredensial asli tidak disimpan di repository.
- Function URL dan API key dimasukkan secara manual pada frontend.
- Input kredensial disamarkan menggunakan tipe password.
- Komunikasi dengan backend menggunakan HTTPS.
- Amazon S3 Block Public Access tetap aktif.
- Akses S3 dilakukan melalui IAM LabRole.
- Detail kesalahan internal tidak dikembalikan kepada client.

Penyamaran kredensial pada frontend hanya melindungi tampilan dari
pengamatan langsung, bukan dari Developer Tools browser.

API key yang pernah terekspos sebaiknya diganti.

## Pemecahan masalah singkat

| Gejala | Kemungkinan penyebab | Tindakan |
|---|---|---|
| `401` pada semua request | API key salah atau belum diatur | Periksa environment variable dan header `x-api-key` |
| `403` dari Function URL | Resource-based policy belum lengkap | Periksa izin Function URL |
| `500` | BUCKET_NAME salah atau izin S3 kurang | Periksa environment variable dan CloudWatch Logs |
| Timeout | Batas waktu terlalu kecil | Atur timeout 10 detik |
| CORS Error | Konfigurasi CORS belum sesuai | Periksa origin, header, dan method |
| Failed to Fetch | URL salah, CORS, atau koneksi bermasalah | Periksa Function URL dan Developer Tools |
| Frontend Disconnected | Backend tidak aktif atau kredensial salah | Periksa status AWS Lab dan API key |

## Cleanup

Dilakukan **setelah** bukti pengujian dan video demo selesai:

1. Lambda → Configuration → Function URL → **Delete** (endpoint publik mati).
2. **Delete function** `equipment-handler`.
3. S3 → bucket `equipment-loan-gshn` → **Empty** (menghapus semua objek,
   versi, dan penanda hapus), lalu **Delete bucket**.
   Penghapusan objek satu per satu tidak cukup karena Versioning aktif.
4. CloudWatch → Log groups → hapus `/aws/lambda/equipment-handler`.
5. Verifikasi bahwa resource milik proyek sudah dihapus.

`LabRole` adalah bagian dari sandbox dan tidak dihapus. Fungsi lain yang
dibuat otomatis oleh sistem lab bukan milik proyek ini dan tidak boleh diubah.

Frontend dan source code lokal tetap tersedia setelah cleanup, tetapi
operasi API tidak dapat dijalankan sampai backend di-deploy kembali.

## Pengelolaan biaya

- Menggunakan layanan serverless dengan biaya berdasarkan pemakaian.
- Tidak memakai EC2, RDS, NAT Gateway, atau Load Balancer.
- Frontend dijalankan secara lokal sehingga tidak membutuhkan layanan hosting.
- Seluruh resource proyek dibersihkan setelah pengambilan bukti.
