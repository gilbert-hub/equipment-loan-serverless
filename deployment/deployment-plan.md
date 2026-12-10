# Deployment Plan - Equipment Loan System (Track C: Serverless)

Dokumentasi deployment, konfigurasi infrastruktur, integrasi frontend,
pengujian, monitoring, pemulihan, dan cleanup resource AWS untuk proyek
Equipment Loan System.

Dokumentasi ini disusun agar implementasi sistem dapat dilakukan kembali
apabila resource AWS Academy Sandbox sudah tidak tersedia.

## Dokumentasi terkait

- [README Utama](../README.md)
- [Diagram Arsitektur](../docs/architecture.png)
- [Design Brief](../docs/design-brief.md)
- [Design Brief PDF](../docs/543841_GSHN_DesignBrief_CC.pdf)
- [Bukti Pengujian](../docs/evidence/README.md)
- [Video Demonstrasi](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing)

## Lingkungan

| Parameter | Keterangan |
|---|---|
| Platform | AWS Academy Sandbox |
| Track | Track C (Serverless) |
| Durasi sesi lab | 180 menit |
| AWS Region | `us-east-1` |
| IAM Execution Role | `LabRole` |
| Backend Runtime | Python 3.12 |
| Backend Architecture | x86_64 |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Local Web Server | VS Code Live Server |
| API Communication | HTTPS dan Fetch API |
| Deployment awal | 5 Desember 2026 |
| Deployment terakhir | 10 Desember 2026 |

Resource sandbox bersifat sementara dan dapat hilang ketika lingkungan
lab direset. Oleh karena itu, seluruh langkah deployment dapat diulang
menggunakan source code dan dokumentasi pada repository ini.

IAM `LabRole` merupakan peran bawaan lingkungan sandbox dan tidak dibuat
secara manual.

## Arsitektur Deployment

![Arsitektur Equipment Loan System](../docs/architecture.png)

Alur komunikasi sistem:

```text
Web Browser / curl
        |
        | HTTPS + x-api-key
        v
Lambda Function URL
        |
        v
AWS Lambda (Python 3.12)
        |
        +------> Amazon S3
        |
        +------> Amazon CloudWatch Logs
```

Frontend dijalankan secara lokal menggunakan Live Server, sedangkan
backend, penyimpanan data, dan monitoring berjalan pada AWS.

Seluruh operasi penyimpanan dilakukan melalui AWS Lambda. Frontend
tidak mengakses Amazon S3 secara langsung.

## Layanan yang digunakan

| Layanan | Peran | Nama resource |
|---|---|---|
| Web Frontend | Antarmuka pengelolaan inventaris | `frontend/` |
| Lambda Function URL | Endpoint HTTPS | URL tidak dipublikasikan |
| AWS Lambda | Routing, autentikasi, validasi, dan logika CRUD | `equipment-handler` |
| Amazon S3 | Penyimpanan data, satu objek JSON per alat | `equipment-loan-gshn` |
| Amazon CloudWatch Logs | Monitoring dan log eksekusi | `/aws/lambda/equipment-handler` |
| AWS IAM | Izin Lambda ke S3 dan CloudWatch | `LabRole` |

Seluruh layanan AWS yang digunakan bersifat managed dan tidak
memerlukan pengelolaan server secara langsung.

API Gateway dan DynamoDB tidak tersedia pada lingkungan sandbox yang
digunakan. Oleh karena itu, implementasi menggunakan Lambda Function URL
sebagai endpoint HTTPS dan Amazon S3 sebagai penyimpanan data.

## 1. Persiapan Deployment

### 1.1 Persiapan lingkungan AWS

1. Buka AWS Academy Sandbox.
2. Klik **Start Lab**.
3. Tunggu hingga lingkungan lab siap digunakan.
4. Buka AWS Management Console.
5. Pastikan region yang digunakan adalah `us-east-1`.
6. Pastikan IAM `LabRole` tersedia.

### 1.2 Persiapan lingkungan lokal

Perangkat lunak yang digunakan:

- Visual Studio Code.
- Git.
- Git Bash.
- Web browser.
- Ekstensi Live Server.

Clone repository apabila belum tersedia pada perangkat lokal:

```bash
git clone https://github.com/gilbert-hub/equipment-loan-serverless.git

cd equipment-loan-serverless
```

Apabila repository sudah tersedia, periksa status repository:

```bash
git status
```

Untuk mengambil pembaruan terbaru dari GitHub:

```bash
git pull origin main
```

Pastikan perubahan lokal yang belum disimpan telah diamankan sebelum
menjalankan `git pull`.

### 1.3 Pemeriksaan resource yang sudah tersedia

Apabila deployment dilakukan setelah sesi sandbox sebelumnya berakhir,
periksa terlebih dahulu apakah resource proyek masih tersedia.

| Resource | Pemeriksaan |
|---|---|
| Amazon S3 | Periksa bucket `equipment-loan-gshn` |
| AWS Lambda | Periksa fungsi `equipment-handler` |
| Lambda Function URL | Periksa URL pada konfigurasi Lambda |
| CloudWatch Logs | Periksa log group `/aws/lambda/equipment-handler` |
| IAM | Pastikan `LabRole` tersedia |

Apabila resource masih tersedia, gunakan kembali resource tersebut
setelah memastikan konfigurasinya sesuai.

Apabila resource sudah tidak tersedia, lakukan deployment ulang
mengikuti langkah berikut.

Jangan menghapus atau mengubah resource lain yang bukan bagian dari
proyek Equipment Loan System.

## 2. Langkah Deployment

### 2.1 Amazon S3

Amazon S3 digunakan sebagai penyimpanan utama data inventaris.

1. Buka layanan Amazon S3.
2. Pilih **Create bucket**.
3. Gunakan nama bucket `equipment-loan-gshn`.
4. Pilih region `us-east-1`.
5. Pastikan Block Public Access tetap aktif.
6. Aktifkan Bucket Versioning.
7. Klik **Create bucket**.

Konfigurasi yang digunakan:

| Parameter | Nilai |
|---|---|
| Bucket Name | `equipment-loan-gshn` |
| Region | `us-east-1` |
| Block Public Access | Enabled |
| Bucket Versioning | Enabled |
| Public Access | Tidak diizinkan |
| Penyimpanan | Satu objek JSON per alat |

Apabila nama bucket sudah digunakan atau tidak tersedia, gunakan nama
bucket lain yang unik dan sesuaikan environment variable `BUCKET_NAME`
pada AWS Lambda.

Format object key yang digunakan:

```text
equipment/{id}.json
```

Contoh:

```text
equipment/EQ001.json
```

Bucket Versioning digunakan untuk mendukung pengujian pemulihan data
yang terhapus melalui API.

Bukti konfigurasi:

![S3 Versioning](../docs/evidence/s3-versioning.png)

![S3 Block Public Access](../docs/evidence/sec-block-public.png)

### 2.2 AWS Lambda

1. Buka layanan AWS Lambda.
2. Pilih **Create function**.
3. Pilih **Author from scratch**.
4. Masukkan nama fungsi `equipment-handler`.
5. Pilih runtime Python 3.12.
6. Pilih arsitektur x86_64.
7. Pada bagian execution role, pilih penggunaan peran yang sudah ada.
8. Pilih `LabRole`.
9. Klik **Create function**.

Konfigurasi Lambda:

| Parameter | Nilai |
|---|---|
| Function Name | `equipment-handler` |
| Runtime | Python 3.12 |
| Architecture | x86_64 |
| Execution Role | `LabRole` |
| Handler | `lambda_function.lambda_handler` |
| Timeout | 10 seconds |
| Initial Memory | 128 MB |

Pembuatan IAM role baru biasanya dibatasi pada lingkungan sandbox.
Gunakan `LabRole` yang sudah disediakan.

#### Environment Variables

Buka:

Configuration → Environment variables → Edit.

Tambahkan environment variable berikut:

```env
BUCKET_NAME=equipment-loan-gshn
API_KEY=<YOUR_SECRET_API_KEY>
```

Keterangan:

- `BUCKET_NAME`: nama bucket Amazon S3 yang digunakan.
- `API_KEY`: string rahasia yang digunakan untuk autentikasi API.

Contoh konfigurasi tersedia pada:

[config.example.env](config.example.env)

Jangan menggunakan placeholder sebagai API key aktual. Gunakan string
acak yang kuat dan jangan menyimpannya di repository.

#### Konfigurasi umum Lambda

Buka:

Configuration → General configuration → Edit.

Atur:

- Memory: 128 MB.
- Timeout: 10 detik.

Konfigurasi memori dapat disesuaikan berdasarkan kebutuhan dan hasil
pengujian performa.

#### Deployment source code

1. Buka file `lambda/lambda_function.py` pada repository.
2. Salin seluruh source code.
3. Buka tab **Code** pada AWS Lambda.
4. Tempel source code ke file `lambda_function.py`.
5. Pastikan handler menggunakan `lambda_function.lambda_handler`.
6. Klik **Deploy**.

Bukti konfigurasi:

![Lambda Execution Role](../docs/evidence/lambda-config-role.png)

![Lambda General Configuration](../docs/evidence/lambda-config-general.png)

### 2.3 Lambda Function URL

Lambda Function URL digunakan sebagai endpoint HTTPS untuk mengakses
backend tanpa menggunakan Amazon API Gateway.

1. Buka fungsi Lambda `equipment-handler`.
2. Buka Configuration → Function URL.
3. Pilih **Create function URL**.
4. Gunakan auth type `NONE`.
5. Gunakan invoke mode `BUFFERED`.
6. Simpan konfigurasi.

| Parameter | Nilai |
|---|---|
| Auth Type | NONE |
| Invoke Mode | BUFFERED |
| Protocol | HTTPS |
| Application Authentication | Header `x-api-key` |

#### Resource-based policy

Buka:

Configuration → Permissions → Resource-based policy statements.

Pastikan terdapat dua pernyataan izin berikut:

| Action | Principal | Condition |
|---|---|---|
| `lambda:InvokeFunctionUrl` | `*` | `lambda:FunctionUrlAuthType = NONE` |
| `lambda:InvokeFunction` | `*` | `lambda:InvokedViaFunctionUrl = true` |

Kondisi pada pernyataan kedua membatasi izin invoke publik tersebut
agar hanya berlaku melalui Function URL.

Tanpa konfigurasi izin yang sesuai, request eksternal dapat ditolak
dengan HTTP 403 Forbidden.

Apabila izin belum tersedia, gunakan konfigurasi Add permissions
pada AWS Lambda dan pastikan kedua pernyataan tersebut terbentuk.

Function URL menggunakan auth type `NONE`, sehingga autentikasi
operasi API dilakukan pada tingkat aplikasi oleh source code Lambda.

Setiap request API harus menyertakan header:

```text
x-api-key: <YOUR_SECRET_API_KEY>
```

Function URL dan API key aktual tidak dicantumkan pada dokumentasi
publik.

### 2.4 Konfigurasi CORS

Cross-Origin Resource Sharing (CORS) diaktifkan agar frontend yang
dijalankan secara lokal dapat berkomunikasi dengan backend AWS melalui
browser.

Buka:

Configuration → Function URL → Edit → Configure cross-origin resource sharing.

Gunakan konfigurasi berikut:

| Parameter | Nilai |
|---|---|
| CORS | Enabled |
| Allow Origins | `*` |
| Allow Headers | `content-type`, `x-api-key` |
| Allow Methods | GET, POST, PUT, PATCH, DELETE |
| Allow Credentials | Disabled |
| Max Age | 3600 seconds |

Klik **Save** untuk menyimpan konfigurasi.

Method PATCH diizinkan dalam konfigurasi CORS, tetapi tidak
diimplementasikan pada backend. Operasi pembaruan data menggunakan PUT.

CORS tidak menggantikan autentikasi API key. Autentikasi tetap dilakukan
oleh kode AWS Lambda.

Penggunaan wildcard origin merupakan konfigurasi untuk kebutuhan
prototipe akademik.

Pada lingkungan produksi, origin sebaiknya dibatasi pada domain
frontend yang digunakan.

## 3. Pengujian Backend

### 3.1 Konfigurasi environment variable lokal

Buka Git Bash dari root repository.

Jalankan:

```bash
export API_URL="<FUNCTION_URL>"
export API_KEY="<API_KEY>"
```

Function URL dimasukkan tanpa garis miring pada bagian akhir.

Pastikan kedua environment variable sudah tersedia tanpa menampilkan
nilai kredensial:

```bash
if [[ -n "$API_URL" && -n "$API_KEY" ]]; then
  echo "API configuration ready"
else
  echo "API configuration missing"
fi
```

Environment variable tersebut berlaku pada sesi terminal yang sedang
digunakan dan mungkin perlu diatur kembali ketika terminal ditutup.

### 3.2 Pengujian koneksi awal

Jalankan:

```bash
curl -i "$API_URL/equipment" \
  -H "x-api-key: $API_KEY"
```

Hasil yang diharapkan:

```text
HTTP 200 OK
```

Apabila belum terdapat data inventaris, respons dapat berupa daftar
kosong:

```json
[]
```

### 3.3 Smoke test otomatis

Jalankan:

```bash
bash tests/smoke_test.sh
```

Hasil yang diharapkan:

```text
14 lulus, 0 gagal
```

Pengujian mencakup:

- Autentikasi API key.
- Create, Read, Update, dan Delete.
- Validasi input.
- Validasi format JSON.
- Penanganan ID duplikat.
- Penanganan data yang tidak ditemukan.
- Penanganan route yang tidak dikenal.
- Pembersihan data pengujian.

Hasil deployment terakhir: **14/14 pemeriksaan berhasil.**

![Smoke Test Output](../docs/evidence/smoke-test-output.png)

Karena S3 Versioning aktif, penghapusan data pengujian melalui API
dapat meninggalkan versi objek sebelumnya dan delete marker.

### 3.4 Daftar endpoint

| Method | Endpoint | Fungsi | Status sukses |
|---|---|---|---|
| POST | `/equipment` | Menambahkan alat | 201 |
| GET | `/equipment` | Menampilkan daftar alat | 200 |
| GET | `/equipment/{id}` | Menampilkan detail alat | 200 |
| PUT | `/equipment/{id}` | Memperbarui data alat | 200 |
| DELETE | `/equipment/{id}` | Menghapus alat | 200 |

Detail perintah curl, hasil pengujian, dan screenshot tersedia pada:

[docs/evidence/README.md](../docs/evidence/README.md)

## 4. Menjalankan Web Frontend

Frontend menggunakan HTML, CSS, dan JavaScript murni tanpa framework,
npm, maupun proses build.

Struktur file frontend:

```text
frontend/
├── index.html
├── style.css
└── script.js
```

### 4.1 Menjalankan Live Server

1. Pastikan AWS Lambda dan Amazon S3 masih aktif.
2. Buka repository menggunakan Visual Studio Code.
3. Instal ekstensi Live Server apabila belum tersedia.
4. Buka file `frontend/index.html`.
5. Klik kanan pada file tersebut.
6. Pilih **Open with Live Server**.

Contoh alamat frontend lokal:

```text
http://127.0.0.1:5500/frontend/index.html
```

Port dan path dapat berbeda tergantung konfigurasi Live Server.

### 4.2 Menghubungkan frontend dengan AWS

1. Buka bagian API Configuration.
2. Masukkan Lambda Function URL yang aktif.
3. Masukkan API key yang sesuai dengan environment variable Lambda.
4. Klik **Connect to AWS**.
5. Pastikan indikator koneksi menampilkan **Connected to AWS**.
6. Pastikan dashboard dan daftar inventaris berhasil dimuat.

Frontend berjalan secara lokal, sedangkan backend dan penyimpanan
data berjalan pada AWS.

Frontend tidak mengakses Amazon S3 secara langsung. Seluruh operasi
penyimpanan dilakukan melalui AWS Lambda.

Apabila Function URL atau API key berubah setelah deployment ulang,
konfigurasi pada frontend harus diperbarui.

## 5. Pengujian Frontend

Lakukan pengujian manual melalui browser setelah frontend berhasil
terhubung dengan backend AWS.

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

Dashboard menampilkan:

- Total alat.
- Jumlah alat tersedia.
- Jumlah alat dipinjam.

Informasi tersebut dihitung berdasarkan data inventaris yang diterima
dari backend.

### Hasil pengujian frontend

Berdasarkan dokumentasi pengujian manual pada deployment terakhir,
seluruh 9 kategori pengujian frontend berhasil.

Hasil: **9/9 kategori berhasil.**

Pengujian frontend dilakukan secara manual dan belum menggunakan
framework automated frontend testing.

Dokumentasi demonstrasi frontend tersedia pada:

[Video Demonstrasi Equipment Loan System](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing)

## 6. Monitoring menggunakan Amazon CloudWatch Logs

Amazon CloudWatch Logs digunakan untuk mencatat aktivitas eksekusi
AWS Lambda, mengamati penggunaan resource, dan membantu troubleshooting.

### 6.1 Verifikasi log group

1. Jalankan request API agar fungsi Lambda dieksekusi.
2. Buka AWS Management Console.
3. Buka layanan Amazon CloudWatch.
4. Pilih Logs → Log groups.
5. Cari log group:

```text
/aws/lambda/equipment-handler
```

6. Buka log group tersebut.
7. Pilih log stream terbaru yang relevan.
8. Periksa informasi eksekusi Lambda.

Log group umumnya dibuat secara otomatis ketika fungsi Lambda
dieksekusi, selama execution role memiliki izin CloudWatch Logs
yang diperlukan.

### 6.2 Informasi log eksekusi

| Informasi | Keterangan |
|---|---|
| INIT_START | Inisialisasi runtime Lambda |
| START | Awal eksekusi request |
| Request Log | Informasi method dan endpoint yang dicatat aplikasi |
| END | Akhir eksekusi request |
| REPORT | Ringkasan durasi dan penggunaan resource |
| Error Log | Informasi kesalahan ketika terjadi kegagalan |

### 6.3 Hasil monitoring deployment terakhir

Screenshot berikut diperoleh pada deployment tanggal 10 Desember 2026.

![CloudWatch Execution Log](../docs/evidence/cloudwatch-execution-log.png)

Hasil salah satu eksekusi request `GET /equipment`:

| Parameter | Hasil |
|---|---|
| Lambda Function | `equipment-handler` |
| Runtime | Python 3.12 |
| Duration | 629.65 ms |
| Billed Duration | 1070 ms |
| Memory Size | 128 MB |
| Max Memory Used | 93 MB |
| Init Duration | 440.10 ms |

Penggunaan memori berdasarkan laporan tersebut:

```text
Memory utilization = (93 / 128) × 100%
                   = 72.66%
```

Sisa kapasitas memori:

```text
128 MB - 93 MB = 35 MB
```

Adanya Init Duration menunjukkan bahwa eksekusi tersebut mengalami
cold start.

Perkiraan total durasi inisialisasi dan eksekusi:

```text
440.10 ms + 629.65 ms = 1069.75 ms
```

Nilai tersebut konsisten dengan Billed Duration sebesar 1070 ms.

Hasil monitoring menunjukkan bahwa Lambda berhasil menjalankan
request dengan penggunaan memori di bawah kapasitas yang dialokasikan
pada eksekusi yang diamati.

Namun, hasil satu eksekusi belum cukup untuk menentukan performa
rata-rata maupun konfigurasi memori yang optimal.

### 6.4 Keterbatasan monitoring

Monitoring pada proyek ini berfokus pada CloudWatch Logs.

Belum dilakukan:

- Konfigurasi CloudWatch Alarm.
- Pembuatan dashboard monitoring khusus.
- Load testing.
- Concurrency testing.
- Analisis persentil latensi.
- Benchmark optimasi memori Lambda.

Detail hasil monitoring tersedia pada:

[docs/evidence/README.md](../docs/evidence/README.md)

## 7. Pengujian Persistensi dan Pemulihan

Pengujian persistensi dan pemulihan telah didokumentasikan pada
deployment sebelumnya.

Prosedur berikut dapat digunakan untuk mengulang pengujian apabila
diperlukan.

### 7.1 Pengujian persistensi

Tujuan: memastikan data tidak bergantung pada lingkungan eksekusi
sementara AWS Lambda.

1. Tambahkan data alat melalui API.
2. Periksa objek JSON pada Amazon S3.
3. Ubah data alat melalui API.
4. Pastikan versi objek sebelumnya masih tersedia.
5. Ubah konfigurasi memori Lambda dari 128 MB menjadi 256 MB.
6. Simpan konfigurasi dan tunggu perubahan selesai.
7. Jalankan GET terhadap data yang sama.
8. Pastikan data tetap tersedia dan tidak berubah.

Hasil yang diharapkan: HTTP 200 OK dengan data yang sama.

Bukti pengujian:

- [Objek tersimpan pada Amazon S3](../docs/evidence/persist-1-s3.png)
- [Data tetap tersedia setelah lingkungan Lambda dibuat ulang](../docs/evidence/persist-2-after-redeploy.png)

### 7.2 Pemulihan A: data terhapus

Tujuan: menguji pemulihan data menggunakan S3 Versioning.

1. Buat data khusus untuk pengujian.
2. Hapus data tersebut melalui endpoint DELETE.
3. Pastikan request GET berikutnya menghasilkan HTTP 404.
4. Buka bucket Amazon S3.
5. Aktifkan tampilan versi objek.
6. Cari delete marker pada objek yang diuji.
7. Hapus hanya delete marker yang terkait.
8. Jangan menghapus versi objek sebelumnya.
9. Jalankan GET terhadap data yang dipulihkan.

Hasil yang diharapkan: HTTP 200 OK dengan data yang sama seperti
sebelum penghapusan.

Bukti pengujian:

- [Recovery A - Delete Marker](../docs/evidence/recovery-a-1.png)
- [Recovery A - Pemulihan Objek](../docs/evidence/recovery-a-2.png)
- [Recovery A - Data Kembali](../docs/evidence/recovery-a-3.png)

### 7.3 Pemulihan B: kesalahan konfigurasi

Tujuan: memastikan kesalahan konfigurasi dapat ditangani tanpa
membocorkan informasi internal sistem.

1. Catat nilai `BUCKET_NAME` yang benar.
2. Ubah `BUCKET_NAME` menjadi nama bucket yang tidak tersedia.
3. Simpan konfigurasi Lambda.
4. Jalankan request GET.
5. Pastikan respons menghasilkan HTTP 500 Internal Server Error.
6. Pastikan pesan error yang diterima bersifat generik.
7. Kembalikan `BUCKET_NAME` ke nilai yang benar.
8. Simpan konfigurasi.
9. Jalankan kembali request GET.

Hasil yang diharapkan setelah konfigurasi dipulihkan: HTTP 200 OK.

Bukti pengujian:

- [Recovery B - Kesalahan Konfigurasi](../docs/evidence/recovery-b-config.png)
- [Recovery B - HTTP 500](../docs/evidence/recovery-b-500.png)
- [Recovery B - Sistem Pulih](../docs/evidence/recovery-b-ok.png)

Pengujian kesalahan konfigurasi dilakukan pada lingkungan pengujian,
bukan ketika sistem sedang digunakan untuk operasi penting.

## 8. Keamanan

### 8.1 Mekanisme keamanan yang diterapkan

- API key disimpan pada environment variable AWS Lambda.
- Kredensial asli tidak disimpan pada source code repository.
- Function URL dan API key dimasukkan secara manual pada frontend.
- Input kredensial disamarkan menggunakan tipe password.
- Komunikasi dengan backend menggunakan HTTPS.
- Amazon S3 Block Public Access tetap aktif.
- Akses S3 dilakukan melalui IAM `LabRole`.
- Request API diperiksa melalui header `x-api-key`.
- Input pengguna divalidasi oleh backend.
- Detail kesalahan internal tidak dikembalikan kepada client.

### 8.2 Pengujian autentikasi

Request tanpa API key:

```bash
curl -i "$API_URL/equipment"
```

Request dengan API key yang salah:

```bash
curl -i "$API_URL/equipment" \
  -H "x-api-key: salah"
```

Hasil yang diharapkan:

```text
HTTP 401 Unauthorized
```

![API Unauthorized](../docs/evidence/sec-401.png)

### 8.3 Pengujian keamanan Amazon S3

Pastikan Block Public Access aktif dan objek S3 tidak dapat diakses
secara langsung tanpa otorisasi.

Hasil yang diharapkan:

```text
AccessDenied
```

![S3 Private Access](../docs/evidence/sec-s3-private.png)

### 8.4 Pengelolaan kredensial

Kredensial berikut tidak boleh dipublikasikan:

- AWS Access Key ID.
- AWS Secret Access Key.
- AWS Session Token.
- API key aktual.

Function URL aktual juga tidak dicantumkan pada dokumentasi publik
proyek.

Penyamaran kredensial pada frontend hanya melindungi tampilan dari
pengamatan langsung, bukan dari Developer Tools browser.

API key yang pernah terekspos sebaiknya diganti.

Setelah selesai menggunakan terminal, environment variable lokal dapat
dihapus menggunakan:

```bash
unset API_URL
unset API_KEY
```

Perintah tersebut hanya menghapus environment variable dari sesi
terminal saat ini dan tidak menghapus kredensial dari riwayat terminal
atau konfigurasi AWS.

### 8.5 Keterbatasan keamanan

Penggunaan auth type `NONE` dan satu API key bersama merupakan
mekanisme autentikasi sederhana untuk prototipe akademik.

Sistem belum menyediakan:

- Autentikasi pengguna individual.
- Role-based access control.
- Manajemen sesi pengguna.
- Rotasi API key otomatis.
- Audit keamanan menyeluruh.
- Pembatasan request pada tingkat API Gateway.

Untuk lingkungan produksi, mekanisme autentikasi dan otorisasi yang
lebih kuat perlu dipertimbangkan.

## 9. Pemecahan Masalah

| Gejala | Kemungkinan penyebab | Tindakan |
|---|---|---|
| HTTP 400 | Input atau format JSON tidak valid | Periksa request body dan atribut data |
| HTTP 401 | API key salah atau belum diatur | Periksa environment variable dan header `x-api-key` |
| HTTP 403 | Resource-based policy belum lengkap | Periksa izin Function URL |
| HTTP 404 | ID atau endpoint tidak ditemukan | Periksa URL, route, dan ID alat |
| HTTP 409 | ID alat sudah digunakan | Gunakan ID yang berbeda |
| HTTP 500 | BUCKET_NAME salah, izin S3 kurang, atau kesalahan backend | Periksa environment variable dan CloudWatch Logs |
| Lambda Timeout | Waktu eksekusi melebihi batas | Periksa log dan konfigurasi timeout |
| CORS Error | Konfigurasi CORS belum sesuai | Periksa origin, header, dan method |
| Failed to Fetch | URL salah, CORS, atau koneksi bermasalah | Periksa Function URL dan Developer Tools |
| Frontend Disconnected | Backend tidak aktif atau kredensial salah | Periksa status AWS Lab dan API key |
| Log Group tidak ditemukan | Lambda belum dijalankan atau izin logging kurang | Jalankan request dan periksa LabRole |
| Data tidak ditemukan setelah deployment ulang | Bucket lama tidak tersedia atau data belum dibuat | Periksa bucket dan konfigurasi BUCKET_NAME |
| AWS Console tidak dapat diakses | Sesi sandbox berakhir | Aktifkan kembali lab apabila masih tersedia |

Apabila terjadi kesalahan backend, gunakan CloudWatch Logs untuk
memeriksa informasi eksekusi dan mengidentifikasi penyebab masalah.

Jangan langsung menghapus atau membuat ulang seluruh resource sebelum
memeriksa konfigurasi yang sudah tersedia.

## 10. Dokumentasi dan Pengumpulan Bukti

Setelah deployment dan pengujian selesai, dokumentasikan hasil
implementasi sebelum melakukan cleanup.

Bukti yang dikumpulkan meliputi:

- Konfigurasi Amazon S3 Versioning.
- Konfigurasi Amazon S3 Block Public Access.
- Konfigurasi IAM execution role Lambda.
- Konfigurasi umum AWS Lambda.
- Hasil smoke test otomatis.
- Pengujian CRUD melalui curl.
- Pengujian persistensi data.
- Pengujian autentikasi API key.
- Pengujian akses privat Amazon S3.
- Pengujian pemulihan data.
- Pengujian pemulihan kesalahan konfigurasi.
- Monitoring menggunakan CloudWatch Logs.
- Demonstrasi frontend melalui browser.

Seluruh screenshot disimpan pada:

```text
docs/evidence/
```

Dokumentasi lengkap tersedia pada:

[docs/evidence/README.md](../docs/evidence/README.md)

### Video Demonstrasi

Video demonstrasi telah disusun menggunakan rekaman layar implementasi,
dokumentasi proyek, bukti pengujian, dan narasi penjelasan.

| Parameter | Keterangan |
|---|---|
| Durasi | Sekitar 4 menit 54 detik |
| Resolusi | Full HD (1920 × 1080) |
| Format | MP4 |
| Penyimpanan | Google Drive |

**[Tonton Video Demonstrasi Equipment Loan System](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing)**

Video demonstrasi mencakup arsitektur, pemilihan layanan AWS,
implementasi backend, frontend, pengujian API, keamanan, persistensi,
pemulihan, monitoring, dan keterbatasan sistem.

## 11. Cleanup Resource AWS

Cleanup direncanakan setelah seluruh proses implementasi, pengujian,
pengumpulan bukti, dan perekaman demonstrasi selesai.

### 11.1 Persiapan cleanup

Sebelum melakukan cleanup, pastikan:

- Source code telah disimpan pada repository.
- Diagram arsitektur telah diperbarui.
- Dokumentasi deployment telah tersedia.
- Bukti pengujian telah disimpan.
- Screenshot CloudWatch Logs telah disimpan.
- Video demonstrasi telah selesai.
- Tidak ada data penting yang masih diperlukan pada bucket.

Cleanup bersifat destruktif dan dapat menghapus data secara permanen.

### 11.2 Menghapus Lambda Function URL

1. Buka AWS Lambda.
2. Pilih fungsi `equipment-handler`.
3. Buka Configuration → Function URL.
4. Pilih **Delete**.
5. Konfirmasi penghapusan.

Langkah ini menonaktifkan endpoint publik yang digunakan frontend
dan client API.

### 11.3 Menghapus fungsi AWS Lambda

1. Buka daftar fungsi AWS Lambda.
2. Pilih `equipment-handler`.
3. Pilih **Delete function**.
4. Konfirmasi penghapusan.

Jangan menghapus fungsi lain yang bukan bagian dari proyek.

### 11.4 Menghapus bucket Amazon S3

1. Buka Amazon S3.
2. Pilih bucket `equipment-loan-gshn`.
3. Pilih **Empty**.
4. Konfirmasi pengosongan bucket.
5. Pastikan seluruh objek, versi objek, dan delete marker telah dihapus.
6. Pilih **Delete bucket**.
7. Konfirmasi penghapusan bucket.

Penghapusan objek biasa melalui API tidak cukup karena Bucket
Versioning aktif.

Seluruh versi objek dan delete marker harus dihapus sebelum bucket
dapat dihapus secara permanen.

### 11.5 Menghapus CloudWatch Log Group

1. Buka Amazon CloudWatch.
2. Pilih Logs → Log groups.
3. Cari log group:

```text
/aws/lambda/equipment-handler
```

4. Pilih log group tersebut.
5. Pilih **Delete log group**.
6. Konfirmasi penghapusan.

Pastikan screenshot dan informasi log yang diperlukan telah disimpan
sebelum menghapus log group.

### 11.6 Verifikasi cleanup

| Resource | Kondisi yang diharapkan |
|---|---|
| Lambda Function URL | Tidak tersedia |
| AWS Lambda `equipment-handler` | Tidak tersedia |
| Amazon S3 `equipment-loan-gshn` | Tidak tersedia |
| CloudWatch Log Group | Tidak tersedia |
| IAM `LabRole` | Tetap tersedia |

IAM `LabRole` merupakan bagian dari lingkungan AWS Academy Sandbox
dan tidak boleh dihapus.

Resource lain yang dibuat otomatis oleh sistem lab juga tidak boleh
diubah atau dihapus.

### 11.7 Status cleanup aktual

Sesi AWS Academy Sandbox mengalami session timeout pada tanggal
10 Desember 2026 setelah proses implementasi, pengujian, dan
pengumpulan bukti dilakukan.

Akibat berakhirnya sesi tersebut, cleanup manual dan verifikasi
penghapusan seluruh resource belum dapat diselesaikan.

| Resource | Status aktual |
|---|---|
| Lambda Function URL | Belum terverifikasi |
| AWS Lambda `equipment-handler` | Belum terverifikasi |
| Amazon S3 `equipment-loan-gshn` | Belum terverifikasi |
| CloudWatch Log Group | Belum terverifikasi |
| IAM `LabRole` | Tidak dihapus |

Berakhirnya sesi sandbox tidak secara otomatis menjadi bukti bahwa
seluruh resource proyek telah dihapus.

Apabila resource masih tersedia ketika sesi lab diaktifkan kembali,
cleanup dapat dilanjutkan sesuai prosedur di atas.

Seluruh source code, konfigurasi contoh, dokumentasi, bukti pengujian,
dan video demonstrasi telah disimpan di luar lingkungan sandbox.

## 12. Deployment Ulang

Apabila resource AWS sudah tidak tersedia, sistem dapat diimplementasikan
kembali menggunakan source code pada repository.

Urutan deployment ulang:

1. Aktifkan AWS Academy Sandbox.
2. Periksa resource yang masih tersedia.
3. Buat atau konfigurasi kembali bucket Amazon S3.
4. Aktifkan Block Public Access dan Bucket Versioning.
5. Buat atau konfigurasi kembali AWS Lambda.
6. Gunakan IAM `LabRole`.
7. Atur environment variable.
8. Deploy source code Lambda.
9. Buat atau verifikasi Lambda Function URL.
10. Periksa resource-based policy.
11. Aktifkan CORS.
12. Jalankan smoke test.
13. Jalankan frontend menggunakan Live Server.
14. Masukkan Function URL dan API key yang aktif.
15. Lakukan pengujian frontend.
16. Verifikasi CloudWatch Logs.

Apabila bucket sebelumnya sudah dihapus secara permanen, data lama
tidak otomatis tersedia kembali.

Deployment ulang menggunakan source code hanya membangun kembali
infrastruktur dan logika aplikasi. Pemulihan data membutuhkan versi
objek yang masih tersedia atau salinan backup terpisah.

Frontend dan source code lokal tetap tersedia setelah cleanup, tetapi
operasi API tidak dapat dijalankan sampai backend aktif kembali.

## 13. Pengelolaan Biaya

Arsitektur menggunakan layanan serverless dengan biaya berdasarkan
pemakaian.

### 13.1 Komponen penggunaan resource

| Layanan | Faktor penggunaan |
|---|---|
| AWS Lambda | Jumlah request, durasi eksekusi, dan kapasitas memori |
| Lambda Function URL | Pemanggilan Lambda dan transfer data terkait |
| Amazon S3 | Kapasitas penyimpanan, request, dan transfer data |
| CloudWatch Logs | Volume log yang dikirim dan disimpan |
| Web Frontend | Berjalan secara lokal tanpa layanan hosting AWS |
| IAM | Pengelolaan izin akses |

### 13.2 Strategi pengendalian biaya

- Tidak menggunakan EC2.
- Tidak menggunakan Amazon RDS.
- Tidak menggunakan NAT Gateway.
- Tidak menggunakan Load Balancer.
- Tidak menggunakan Provisioned Concurrency.
- Menggunakan konfigurasi awal Lambda sebesar 128 MB.
- Menggunakan timeout Lambda sebesar 10 detik.
- Menjalankan frontend secara lokal.
- Menggunakan Amazon S3 untuk penyimpanan data prototipe.
- Menghindari pembuatan resource yang tidak diperlukan.
- Merencanakan cleanup setelah seluruh bukti dikumpulkan.

Konfigurasi memori yang lebih kecil tidak selalu menghasilkan biaya
yang lebih rendah karena kapasitas memori juga dapat memengaruhi
performa dan durasi eksekusi Lambda.

Bucket Versioning dapat meningkatkan penggunaan penyimpanan karena
versi objek sebelumnya tetap disimpan.

CloudWatch Logs juga dapat menambah penggunaan penyimpanan apabila
log terus dihasilkan dan tidak memiliki kebijakan retensi yang sesuai.

Proyek ini belum melakukan pengukuran biaya aktual secara menyeluruh.

Cleanup manual belum terverifikasi akibat session timeout AWS Academy
Sandbox.

## 14. Checklist Deployment dan Finalisasi

### Persiapan

- [x] Repository GitHub tersedia.
- [x] Source code backend tersedia.
- [x] Source code frontend tersedia.
- [x] Design brief tersedia.
- [x] Diagram arsitektur tersedia.
- [x] Deployment plan tersedia.

### Infrastruktur AWS

- [x] Amazon S3 dikonfigurasi.
- [x] S3 Block Public Access diaktifkan.
- [x] S3 Bucket Versioning diaktifkan.
- [x] AWS Lambda dikonfigurasi.
- [x] IAM LabRole digunakan.
- [x] Environment variable dikonfigurasi.
- [x] Lambda Function URL dikonfigurasi.
- [x] Resource-based policy dikonfigurasi.
- [x] CORS dikonfigurasi.

### Implementasi dan pengujian

- [x] Implementasi REST API.
- [x] Implementasi operasi CRUD.
- [x] Implementasi autentikasi API key.
- [x] Implementasi validasi input.
- [x] Smoke test backend (14/14).
- [x] Pengujian keamanan API.
- [x] Pengujian keamanan Amazon S3.
- [x] Pengujian persistensi pada deployment sebelumnya.
- [x] Pengujian pemulihan data pada deployment sebelumnya.
- [x] Pengujian pemulihan konfigurasi pada deployment sebelumnya.
- [x] Implementasi frontend.
- [x] Integrasi frontend dengan backend AWS.
- [x] Pengujian frontend (9/9).
- [x] Verifikasi CloudWatch Logs.

### Dokumentasi

- [x] Screenshot konfigurasi AWS.
- [x] Screenshot pengujian backend.
- [x] Screenshot pengujian keamanan.
- [x] Screenshot persistensi dan pemulihan.
- [x] Screenshot CloudWatch Logs.
- [x] Pembaruan diagram arsitektur dengan frontend.
- [x] Perekaman dan penyuntingan video demonstrasi.
- [x] Pengunggahan video demonstrasi ke Google Drive.
- [x] Dokumentasi prosedur deployment ulang.
- [x] Dokumentasi prosedur cleanup.

### Cleanup

- [ ] Penghapusan Lambda Function URL terverifikasi.
- [ ] Penghapusan AWS Lambda terverifikasi.
- [ ] Penghapusan seluruh versi objek S3 terverifikasi.
- [ ] Penghapusan bucket Amazon S3 terverifikasi.
- [ ] Penghapusan CloudWatch Log Group terverifikasi.

Status cleanup belum dapat diverifikasi akibat session timeout
AWS Academy Sandbox.

## 15. Ringkasan Hasil Deployment

| Komponen | Hasil |
|---|---|
| Arsitektur Serverless | Berhasil diimplementasikan |
| AWS Lambda | Berhasil dikonfigurasi |
| Lambda Function URL | Berhasil dikonfigurasi |
| Amazon S3 | Berhasil dikonfigurasi |
| REST API | Berhasil diimplementasikan |
| Backend Smoke Test | 14/14 berhasil |
| Web Frontend | Berhasil diimplementasikan |
| Frontend Testing | 9/9 kategori berhasil |
| API Security | Berhasil diuji |
| S3 Security | Berhasil diuji |
| Data Persistence | Berhasil pada deployment sebelumnya |
| Data Recovery | Berhasil pada deployment sebelumnya |
| Configuration Recovery | Berhasil pada deployment sebelumnya |
| CloudWatch Monitoring | Berhasil diverifikasi |
| Dokumentasi | Tersedia |
| Video Demonstrasi | Tersedia |
| Cleanup Resource | Belum terverifikasi |

## 16. Kesimpulan

Equipment Loan System berhasil diimplementasikan sebagai prototipe
layanan peminjaman alat menggunakan arsitektur serverless pada
lingkungan AWS Academy Sandbox.

AWS Lambda digunakan untuk menjalankan logika aplikasi, Lambda
Function URL menyediakan endpoint HTTPS, Amazon S3 digunakan sebagai
penyimpanan persisten, dan Amazon CloudWatch Logs digunakan untuk
monitoring eksekusi backend.

Frontend berbasis HTML, CSS, dan JavaScript memungkinkan pengguna
mengakses fungsi pengelolaan inventaris melalui browser tanpa harus
menjalankan request API secara manual.

Berdasarkan hasil pengujian yang telah didokumentasikan, seluruh
14 pemeriksaan otomatis backend dan 9 kategori pengujian manual
frontend berhasil.

Dokumentasi deployment ini menyediakan prosedur implementasi,
pengujian, monitoring, pemulihan, troubleshooting, cleanup, dan
deployment ulang apabila resource sandbox sudah tidak tersedia.

Sistem dirancang untuk kebutuhan prototipe akademik dan belum
ditujukan sebagai aplikasi produksi.

---

<p align="center">
  <strong>Equipment Loan Serverless — Deployment Plan</strong><br>
  AWS Lambda · Amazon S3 · Amazon CloudWatch Logs<br>
  Cloud Computing Project<br>
  Universitas Gadjah Mada
</p>
