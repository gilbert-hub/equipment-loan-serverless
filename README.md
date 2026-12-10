<h1 align="center">ARSITEKTUR LAYANAN PEMINJAMAN BARANG</h1>

<p align="center">
  <strong>Komputasi Awan · AWS Academy Sandbox · Track C (Serverless)</strong>
</p>

<p align="center">
  <strong>GILBERT S. H. NAINGGOLAN (GSHN)</strong><br>
  NIM 24/543841/TK/60447 · UGM/FT/DTETI/TIF
</p>

# Equipment Loan System

Layanan peminjaman alat berbasis serverless di AWS untuk mencatat alat, status ketersediaan, dan informasi peminjam melalui API HTTPS dengan operasi CRUD.

Sistem dilengkapi antarmuka web berbasis HTML, CSS, dan JavaScript murni untuk mempermudah pengelolaan inventaris dan aktivitas peminjaman tanpa menggunakan framework.

Tugas Individu Komputasi Awan (Week 12 desain dan setup, Week 14 deployment dan pengujian).

- **Video demo:** [Video Demonstrasi Equipment Loan System](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing)
- **Bukti pengujian:** [docs/evidence/README.md](docs/evidence/README.md)
- **Design brief (desain awal):** [docs/design-brief.md](docs/design-brief.md)
- **Design brief (PDF):** [543841_GSHN_DesignBrief_CC.pdf](docs/543841_GSHN_DesignBrief_CC.pdf)
- **Deployment plan:** [deployment/deployment-plan.md](deployment/deployment-plan.md)

## Arsitektur (As-Built)

Browser (HTML/CSS/JavaScript) atau curl → Lambda Function URL → AWS Lambda → Amazon S3 (+ CloudWatch Logs)

![Arsitektur Equipment Loan System](docs/architecture.png)

Diagram tersebut menggambarkan keseluruhan arsitektur sistem yang telah diimplementasikan, mencakup frontend web, komunikasi HTTPS melalui Lambda Function URL, pemrosesan request oleh AWS Lambda, penyimpanan data pada Amazon S3, serta monitoring melalui Amazon CloudWatch Logs.

Frontend dijalankan secara lokal menggunakan Live Server dan berkomunikasi dengan backend AWS melalui Fetch API dengan konfigurasi CORS yang telah diaktifkan.

| Komponen | Peran |
|---|---|
| Web Frontend | Antarmuka pengelolaan inventaris, dashboard, dan peminjaman menggunakan Fetch API |
| Lambda Function URL | Endpoint HTTPS tunggal dengan auth type `NONE` dan akses dijaga melalui header `x-api-key` |
| AWS Lambda `equipment-handler` | Python 3.12; menangani routing, validasi input, autentikasi, dan operasi CRUD |
| Amazon S3 `equipment-loan-gshn` | Penyimpanan data dengan satu objek JSON per alat, bucket privat, dan Versioning |
| IAM `LabRole` | Execution role bawaan sandbox yang memberikan izin akses ke S3 dan CloudWatch Logs |
| Amazon CloudWatch Logs | Pencatatan log eksekusi Lambda dan kesalahan sistem |

Seluruh layanan AWS yang digunakan bersifat managed, tanpa VPC dan tanpa server yang harus dikelola sendiri.

### Alasan Pemilihan Layanan dan Trade-off

- **Lambda Function URL (bukan API Gateway):** API Gateway tidak tersedia di sandbox. Function URL cukup untuk menyediakan satu endpoint HTTPS, tetapi tidak memiliki routing, throttling, dan API key management bawaan seperti API Gateway. Routing dan pemeriksaan `x-api-key` dilakukan melalui kode Lambda.
- **Amazon S3 (bukan DynamoDB):** DynamoDB tidak tersedia di sandbox. S3 cukup untuk menyimpan satu entitas tanpa relasi dan menyediakan Versioning untuk pemulihan data. Kekurangannya adalah tidak memiliki query dan indeks seperti database, serta daftar data dibaca objek per objek.
- **Auth type `NONE` + API key:** Mempermudah pengujian menggunakan curl maupun browser. Untuk lingkungan produksi, autentikasi yang lebih kuat seperti AWS IAM atau Amazon Cognito melalui API Gateway dapat dipertimbangkan.
- **Vanilla JavaScript:** Frontend dibuat tanpa framework untuk mengurangi kompleksitas, dependensi, dan kebutuhan proses build.

## Entitas Data

Entitas Equipment disimpan sebagai objek JSON pada Amazon S3 dengan format:

`equipment/{id}.json`

| Atribut | Keterangan |
|---|---|
| `id` | Pengenal unik berupa huruf, angka, `-`, atau `_`, maksimal 64 karakter |
| `name` | Nama alat (wajib) |
| `category` | Kategori alat |
| `status` | `available` (default) atau `borrowed` |
| `borrower` | Nama peminjam |
| `borrowed_at` | Tanggal peminjaman |
| `due_date` | Batas tanggal pengembalian |

### Contoh Data JSON

```json
{
  "id": "EQ001",
  "name": "Proyektor Epson",
  "category": "Elektronik",
  "status": "borrowed",
  "borrower": "Contoh Peminjam",
  "borrowed_at": "2026-12-10",
  "due_date": "2026-12-17"
}
```

## Daftar Endpoint API

Seluruh request API wajib menyertakan header `x-api-key`.

| Method | Path | Fungsi | Status Sukses | Status Error |
|---|---|---|---|---|
| POST | `/equipment` | Menambahkan alat | 201 | 400, 401, 409 |
| GET | `/equipment` | Menampilkan seluruh alat | 200 | 401 |
| GET | `/equipment/{id}` | Menampilkan detail alat | 200 | 400, 401, 404 |
| PUT | `/equipment/{id}` | Mengubah data atau status alat | 200 | 400, 401, 404 |
| DELETE | `/equipment/{id}` | Menghapus alat | 200 | 400, 401, 404 |

### HTTP Status Code

| Status Code | Keterangan |
|---|---|
| 200 OK | Request berhasil |
| 201 Created | Data berhasil dibuat |
| 400 Bad Request | Input atau format request tidak valid |
| 401 Unauthorized | API key salah atau tidak tersedia |
| 404 Not Found | Data atau endpoint tidak ditemukan |
| 409 Conflict | ID alat sudah digunakan |
| 500 Internal Server Error | Terjadi kesalahan pada server |

Kesalahan internal server dikembalikan dalam bentuk pesan generik tanpa membocorkan detail internal sistem.

## Layanan dan Teknologi yang Digunakan

### AWS Services

- AWS Lambda
- AWS Lambda Function URL
- Amazon S3
- Amazon CloudWatch Logs
- AWS IAM (LabRole)

**AWS Region:** `us-east-1`

### Backend

- Python 3.12
- Boto3
- REST API
- JSON

### Frontend

- HTML5
- CSS3
- Vanilla JavaScript
- Fetch API

### Development Tools

- Visual Studio Code
- Git
- GitHub
- Git Bash
- Live Server
- Draw.io
- OBS Studio

## Struktur Repository

```text
equipment-loan-serverless/
├── README.md
├── requirements.txt
├── .gitignore
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── lambda/
│   └── lambda_function.py
│
├── deployment/
│   ├── deployment-plan.md
│   └── config.example.env
│
├── tests/
│   └── smoke_test.sh
│
└── docs/
    ├── architecture.png
    ├── architecture.drawio
    ├── design-brief.md
    ├── 543841_GSHN_DesignBrief_CC.pdf
    └── evidence/
        ├── README.md
        ├── cloudwatch-execution-log.png
        ├── curl-delete.png
        ├── curl-get-read.png
        ├── curl-post-create.png
        ├── curl-put-update.png
        ├── lambda-config-general.png
        ├── lambda-config-role.png
        ├── persist-1-s3.png
        ├── persist-2-after-redeploy.png
        ├── recovery-a-1.png
        ├── recovery-a-2.png
        ├── recovery-a-3.png
        ├── recovery-b-500.png
        ├── recovery-b-config.png
        ├── recovery-b-ok.png
        ├── s3-versioning.png
        ├── sec-401.png
        ├── sec-block-public.png
        ├── sec-s3-private.png
        └── smoke-test-output.png
```

| File atau Direktori | Keterangan |
|---|---|
| `frontend/index.html` | Struktur antarmuka website |
| `frontend/style.css` | Desain dan tampilan website |
| `frontend/script.js` | Logika frontend dan komunikasi dengan API |
| `lambda/` | Source code backend AWS Lambda |
| `deployment/` | Dokumentasi deployment dan konfigurasi |
| `tests/` | Skrip pengujian otomatis |
| `docs/` | Dokumentasi proyek dan bukti pengujian |
| `docs/evidence/` | Screenshot dan dokumentasi hasil pengujian |
| `requirements.txt` | Daftar dependensi Python |

## Langkah Deployment

Rincian deployment tersedia pada [deployment/deployment-plan.md](deployment/deployment-plan.md).

### 1. Amazon S3

Buat bucket dengan konfigurasi berikut:

| Konfigurasi | Nilai |
|---|---|
| Bucket Name | `equipment-loan-gshn` |
| Region | `us-east-1` |
| Block Public Access | Enabled |
| Bucket Versioning | Enabled |

Amazon S3 digunakan sebagai penyimpanan utama data inventaris.

Apabila nama bucket tersebut sudah digunakan atau tidak tersedia, gunakan nama bucket lain yang unik dan sesuaikan environment variable `BUCKET_NAME` pada AWS Lambda.

### 2. AWS Lambda

Buat fungsi Lambda dengan konfigurasi berikut:

| Konfigurasi | Nilai |
|---|---|
| Function Name | `equipment-handler` |
| Runtime | Python 3.12 |
| Execution Role | LabRole |
| Handler | `lambda_function.lambda_handler` |
| Timeout | 10 seconds |

Tambahkan environment variable berikut:

```env
BUCKET_NAME=equipment-loan-gshn
API_KEY=<YOUR_SECRET_API_KEY>
```

Salin source code dari `lambda/lambda_function.py` ke AWS Lambda, kemudian klik **Deploy**.

### 3. Lambda Function URL

Buat Function URL melalui menu Configuration pada AWS Lambda.

| Konfigurasi | Nilai |
|---|---|
| Auth Type | NONE |
| Invoke Mode | BUFFERED |

Pastikan resource-based policy memuat izin:

- `lambda:InvokeFunctionUrl` dengan auth type `NONE`.
- `lambda:InvokeFunction` dengan kondisi `lambda:InvokedViaFunctionUrl = true`.

Meskipun Function URL menggunakan auth type `NONE`, akses terhadap operasi API tetap memerlukan API key yang diperiksa oleh kode AWS Lambda.

### 4. Cross-Origin Resource Sharing (CORS)

Aktifkan CORS pada Lambda Function URL agar frontend dapat mengakses backend melalui browser.

| Konfigurasi | Nilai |
|---|---|
| Allow Origins | `*` |
| Allow Headers | `content-type`, `x-api-key` |
| Allow Methods | GET, POST, PUT, PATCH, DELETE |
| Allow Credentials | Disabled |
| Max Age | 3600 seconds |

Konfigurasi tersebut merupakan konfigurasi sandbox yang digunakan saat pengujian. Method PATCH diizinkan pada CORS, tetapi tidak diimplementasikan pada backend.

CORS tidak menggantikan autentikasi API key. Untuk lingkungan produksi, origin sebaiknya dibatasi pada domain frontend yang digunakan.

### 5. Pengujian Backend

Jalankan smoke test melalui Git Bash:

```bash
export API_URL="<FUNCTION_URL>"
export API_KEY="<API_KEY>"

bash tests/smoke_test.sh
```

Function URL dimasukkan tanpa garis miring di bagian akhir.

Skrip menjalankan 14 pemeriksaan yang mencakup autentikasi, CRUD, validasi input, dan penanganan kesalahan. Data pengujian dibersihkan setelah pengujian selesai.

Karena S3 Versioning diaktifkan, penghapusan data melalui API dapat meninggalkan versi objek sebelumnya dan delete marker pada bucket.

Contoh penggunaan curl untuk setiap endpoint tersedia pada [docs/evidence/README.md](docs/evidence/README.md).

## Web Frontend

Frontend merupakan antarmuka pengguna untuk mengakses layanan peminjaman alat melalui browser.

Frontend dibuat menggunakan HTML, CSS, dan JavaScript murni tanpa framework, npm, maupun proses build.

Website dijalankan secara lokal, sedangkan backend dan penyimpanan data berjalan pada AWS.

### Fitur Frontend

| Fitur | Deskripsi |
|---|---|
| API Configuration | Menghubungkan frontend dengan Lambda Function URL dan API key |
| Connection Status | Menampilkan status koneksi ke AWS |
| Dashboard | Menampilkan total alat, alat tersedia, dan alat dipinjam |
| Add Equipment | Menambahkan alat baru |
| Equipment Inventory | Menampilkan daftar alat |
| Edit Equipment | Mengubah informasi alat |
| Borrow Equipment | Mencatat peminjaman alat |
| Return Equipment | Mencatat pengembalian alat |
| Delete Equipment | Menghapus alat |
| Search Equipment | Mencari alat berdasarkan informasi yang tersedia |
| Status Filter | Memfilter alat berdasarkan status ketersediaan |
| Refresh | Memuat ulang data dari AWS |
| Notifications | Menampilkan pesan keberhasilan atau kegagalan operasi |
| Credential Masking | Menyamarkan Function URL dan API key pada antarmuka |

### Cara Menjalankan Frontend

1. Pastikan AWS Lambda dan Amazon S3 sudah dikonfigurasi serta masih aktif.
2. Buka repository menggunakan Visual Studio Code.
3. Instal ekstensi Live Server apabila belum tersedia.
4. Buka folder `frontend/`.
5. Klik kanan pada file `index.html`.
6. Pilih **Open with Live Server**.
7. Masukkan Lambda Function URL dan API key pada bagian API Configuration.
8. Klik **Connect to AWS**.
9. Website akan menampilkan data inventaris dari Amazon S3 melalui AWS Lambda.

Contoh alamat frontend lokal:

```text
http://127.0.0.1:5500/frontend/index.html
```

Port dan path dapat berbeda tergantung konfigurasi Live Server.

Frontend tidak membutuhkan instalasi dependensi tambahan dan belum di-host secara publik.

Apabila Function URL berubah setelah deployment ulang, konfigurasi API pada frontend perlu disesuaikan menggunakan Function URL dan API key yang aktif.

### Alur Komunikasi Frontend dan Backend

```mermaid
sequenceDiagram
    actor User
    participant Browser as Web Frontend
    participant URL as Lambda Function URL
    participant Lambda as AWS Lambda
    participant S3 as Amazon S3

    User->>Browser: Melakukan operasi inventaris
    Browser->>URL: HTTPS Request + x-api-key
    URL->>Lambda: Invoke Function
    Lambda->>Lambda: Autentikasi dan validasi
    Lambda->>S3: Operasi penyimpanan data
    S3-->>Lambda: Hasil operasi
    Lambda-->>URL: JSON Response
    URL-->>Browser: HTTP Response
    Browser-->>User: Memperbarui tampilan
```

Frontend tidak mengakses Amazon S3 secara langsung. Seluruh operasi penyimpanan dilakukan melalui AWS Lambda.

## Hasil Pengujian

### Pengujian Backend

| Kategori | Hasil |
|---|---|
| Smoke Test | 14 lulus, 0 gagal |
| Create | Berhasil |
| Read | Berhasil |
| Update | Berhasil |
| Delete | Berhasil |
| Input Validation | Berhasil |
| API Key Authentication | Berhasil |
| Error Handling | Berhasil |

**Total pengujian otomatis backend: 14/14 pemeriksaan berhasil.**

![Smoke Test Output](docs/evidence/smoke-test-output.png)

### Pengujian Frontend

| No. | Fitur | Hasil |
|---|---|---|
| 1 | Connect to AWS | PASSED |
| 2 | Read Equipment | PASSED |
| 3 | Add Equipment | PASSED |
| 4 | Edit Equipment | PASSED |
| 5 | Borrow Equipment | PASSED |
| 6 | Return Equipment | PASSED |
| 7 | Delete Equipment | PASSED |
| 8 | Search & Filter | PASSED |
| 9 | Refresh | PASSED |

**Total pengujian frontend: 9/9 kategori berhasil.**

Pengujian frontend dilakukan secara manual melalui browser dengan backend AWS yang aktif.

Demonstrasi penggunaan frontend dapat dilihat pada video demonstrasi proyek.

### Pengujian Persistensi, Keamanan, dan Pemulihan

| Kategori | Hasil |
|---|---|
| Persistensi | Data tetap tersedia setelah lingkungan eksekusi Lambda dibuat ulang |
| API Security | Request tanpa API key atau dengan API key salah menghasilkan HTTP 401 |
| S3 Security | Akses publik terhadap objek S3 ditolak dengan AccessDenied |
| Input Validation | Input tidak valid ditolak dengan HTTP 400 |
| Data Recovery | Data yang terhapus dapat dipulihkan melalui S3 Versioning |
| Configuration Recovery | Kesalahan konfigurasi menghasilkan HTTP 500 dan sistem kembali berfungsi setelah konfigurasi diperbaiki |

Hasil persistensi dan pemulihan merujuk pada dokumentasi pengujian deployment sebelumnya.

Detail perintah dan screenshot pengujian backend tersedia pada [docs/evidence/README.md](docs/evidence/README.md).

Pengujian ini berfokus pada fungsionalitas prototipe dan belum mencakup load testing, concurrency testing, maupun audit keamanan secara menyeluruh.

## Monitoring dan Logging

Amazon CloudWatch Logs digunakan untuk mencatat aktivitas eksekusi AWS Lambda, memantau performa, serta membantu proses troubleshooting ketika terjadi kesalahan pada backend.

Log eksekusi tersedia pada log group:

`/aws/lambda/equipment-handler`

Informasi yang dapat diamati melalui CloudWatch Logs meliputi:

- Request yang diterima oleh AWS Lambda.
- HTTP method dan endpoint yang diakses.
- Durasi eksekusi fungsi (Duration).
- Durasi eksekusi yang ditagihkan (Billed Duration).
- Kapasitas memori yang dialokasikan (Memory Size).
- Penggunaan memori maksimum (Max Memory Used).
- Durasi inisialisasi fungsi (Init Duration).
- Informasi kesalahan ketika terjadi kegagalan eksekusi.

### Bukti Eksekusi AWS Lambda

![CloudWatch Execution Log](docs/evidence/cloudwatch-execution-log.png)

Berdasarkan salah satu hasil eksekusi request GET pada endpoint `/equipment`, diperoleh informasi berikut:

| Parameter | Hasil |
|---|---|
| Duration | 629.65 ms |
| Billed Duration | 1070 ms |
| Memory Size | 128 MB |
| Max Memory Used | 93 MB |
| Init Duration | 440.10 ms |

Adanya Init Duration menunjukkan bahwa eksekusi tersebut mengalami proses cold start, yaitu proses inisialisasi lingkungan eksekusi sebelum fungsi Lambda menjalankan request.

Hasil tersebut merupakan contoh dari satu eksekusi Lambda dan tidak merepresentasikan rata-rata performa sistem secara keseluruhan.

CloudWatch Logs juga dapat digunakan untuk membantu mengidentifikasi kesalahan konfigurasi, kegagalan akses Amazon S3, dan kesalahan internal pada backend.

Implementasi monitoring pada proyek ini berfokus pada pencatatan log eksekusi dan belum mencakup konfigurasi CloudWatch Alarm maupun dashboard monitoring khusus.

## Keamanan Sistem

Beberapa mekanisme keamanan yang diterapkan:

- Autentikasi request menggunakan header `x-api-key`.
- Penyimpanan API key pada environment variable AWS Lambda.
- Validasi format ID dan input pengguna.
- Amazon S3 Block Public Access.
- Penggunaan IAM execution role untuk akses AWS Lambda.
- Komunikasi frontend dan backend melalui HTTPS.
- Penanganan kesalahan server menggunakan pesan generik.
- Penyamaran Function URL dan API key pada antarmuka frontend.
- Tidak menanam kredensial asli pada source code frontend.

### Keamanan Amazon S3

Bucket Amazon S3 dikonfigurasi sebagai bucket privat dengan Block Public Access yang diaktifkan.

![S3 Block Public Access](docs/evidence/sec-block-public.png)

Akses terhadap data inventaris dilakukan melalui AWS Lambda menggunakan IAM execution role `LabRole`.

Pengujian akses langsung terhadap objek Amazon S3 tanpa otorisasi menghasilkan respons AccessDenied.

![S3 Private Access](docs/evidence/sec-s3-private.png)

### Keamanan API

Request yang tidak menyertakan API key atau menggunakan API key yang tidak valid ditolak dengan HTTP 401 Unauthorized.

![API Unauthorized](docs/evidence/sec-401.png)

Penyamaran input menggunakan tipe password hanya melindungi tampilan dari pengamatan langsung. Mekanisme tersebut tidak mengenkripsi input atau menyembunyikan kredensial dari Developer Tools browser.

API key yang pernah terekspos sebaiknya diganti.

Penggunaan satu API key bersama merupakan mekanisme autentikasi sederhana untuk kebutuhan prototipe akademik dan belum menyediakan identitas pengguna maupun pembagian hak akses.

## Persistensi dan Pemulihan Data

Data disimpan pada Amazon S3, bukan pada lingkungan eksekusi AWS Lambda.

Dengan demikian, perubahan konfigurasi atau pembuatan ulang lingkungan eksekusi Lambda tidak menghilangkan data inventaris.

### Persistensi Data

Persistensi diuji dengan memastikan bahwa data yang telah disimpan pada Amazon S3 tetap dapat diakses setelah perubahan konfigurasi dan pembuatan ulang lingkungan eksekusi AWS Lambda.

Bukti pengujian:

- [Data tersimpan pada Amazon S3](docs/evidence/persist-1-s3.png)
- [Data tetap tersedia setelah redeployment](docs/evidence/persist-2-after-redeploy.png)

### Pemulihan Data dengan S3 Versioning

S3 Versioning memungkinkan penyimpanan beberapa versi objek.

![S3 Versioning](docs/evidence/s3-versioning.png)

Ketika data dihapus melalui API, S3 membuat delete marker sehingga objek dapat dipulihkan selama versi sebelumnya masih tersedia.

Pemulihan dilakukan dengan menghapus delete marker yang terkait tanpa menghapus versi objek sebelumnya.

Bukti pengujian:

- [Recovery A - Tahap 1](docs/evidence/recovery-a-1.png)
- [Recovery A - Tahap 2](docs/evidence/recovery-a-2.png)
- [Recovery A - Tahap 3](docs/evidence/recovery-a-3.png)

### Pemulihan Kesalahan Konfigurasi

Pengujian pemulihan konfigurasi dilakukan dengan menggunakan konfigurasi `BUCKET_NAME` yang tidak sesuai sehingga backend menghasilkan HTTP 500 Internal Server Error.

Setelah konfigurasi diperbaiki, backend kembali dapat mengakses Amazon S3 dan memberikan respons yang berhasil.

Bukti pengujian:

- [Konfigurasi yang tidak sesuai](docs/evidence/recovery-b-config.png)
- [Respons HTTP 500](docs/evidence/recovery-b-500.png)
- [Sistem kembali berfungsi](docs/evidence/recovery-b-ok.png)

Pengujian persistensi dan pemulihan tersebut didokumentasikan pada deployment sebelumnya dan tetap menjadi bagian dari bukti pengujian proyek.

S3 Versioning membantu pemulihan perubahan dan penghapusan objek, tetapi tidak menggantikan strategi backup dan disaster recovery yang menyeluruh.

## Keterbatasan Sistem

- Amazon S3 bukan database relasional.
- Tidak tersedia query dan indexing seperti pada database.
- Pembacaan daftar inventaris dilakukan objek per objek.
- Autentikasi menggunakan satu API key bersama.
- Belum tersedia sistem akun pengguna dan pembagian hak akses.
- Belum tersedia mekanisme pengendalian konflik perubahan data secara bersamaan.
- Belum tersedia transaksi atomik untuk operasi yang melibatkan beberapa objek.
- AWS Lambda dapat mengalami cold start yang menambah latensi request.
- Frontend masih dijalankan secara lokal.
- Monitoring masih berfokus pada CloudWatch Logs.
- Belum dilakukan load testing dan concurrency testing.
- Resource AWS Academy Sandbox bersifat sementara.
- Sistem dirancang sebagai prototipe akademik, bukan aplikasi produksi.

## Potensi Pengembangan Sistem

Apabila sistem dikembangkan lebih lanjut di luar keterbatasan AWS Academy Sandbox, beberapa pengembangan yang dapat dipertimbangkan adalah:

| Pengembangan | Tujuan |
|---|---|
| Amazon API Gateway | Menyediakan pengelolaan endpoint, routing, throttling, dan integrasi autentikasi yang lebih lengkap |
| Amazon DynamoDB | Menyediakan penyimpanan data dengan kemampuan query, indexing, conditional write, dan transaksi |
| Amazon Cognito | Menyediakan autentikasi pengguna dan pengelolaan identitas |
| Amazon S3 dan CloudFront | Menyediakan hosting dan distribusi frontend melalui HTTPS |
| CloudWatch Alarm | Memberikan notifikasi ketika terjadi kesalahan atau kondisi tertentu |
| AWS Secrets Manager | Meningkatkan pengelolaan dan rotasi kredensial backend |
| CI/CD Pipeline | Mengotomatisasi proses pengujian dan deployment |
| Role-Based Access Control | Membedakan hak akses administrator dan pengguna |

Pengembangan tersebut merupakan rekomendasi untuk implementasi berikutnya dan belum menjadi bagian dari arsitektur yang digunakan pada proyek ini.

## Video Demonstrasi

Video demonstrasi proyek tersedia melalui Google Drive:

**[Tonton Video Demonstrasi Equipment Loan System](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing)**

Video berdurasi sekitar 4 menit 54 detik dan mencakup pembahasan berikut:

1. Pengenalan proyek Equipment Loan System.
2. Arsitektur serverless yang digunakan.
3. Alasan pemilihan layanan AWS dan trade-off.
4. Implementasi AWS Lambda dan Amazon S3.
5. Demonstrasi antarmuka web.
6. Pengujian REST API dan smoke test.
7. Keamanan, persistensi, dan pemulihan data.
8. Monitoring menggunakan Amazon CloudWatch Logs.
9. Keterbatasan dan potensi pengembangan sistem.
10. Kesimpulan implementasi proyek.

Video disusun menggunakan rekaman layar implementasi, dokumentasi proyek, bukti pengujian, serta narasi untuk menjelaskan keseluruhan sistem.

Video demonstrasi dan dokumentasi pengujian dapat digunakan untuk meninjau implementasi proyek meskipun resource AWS Academy Sandbox sudah tidak aktif.

## Cleanup Resource AWS

Cleanup resource AWS direncanakan setelah seluruh proses implementasi, pengujian, dokumentasi, dan perekaman demonstrasi selesai.

### Prosedur Cleanup

1. Buka AWS Lambda.
2. Hapus Function URL untuk menonaktifkan endpoint publik.
3. Hapus fungsi Lambda `equipment-handler`.
4. Buka Amazon S3.
5. Kosongkan bucket `equipment-loan-gshn`, termasuk seluruh objek, versi objek, dan delete marker.
6. Hapus bucket `equipment-loan-gshn`.
7. Buka Amazon CloudWatch.
8. Hapus log group `/aws/lambda/equipment-handler`.
9. Verifikasi bahwa seluruh resource proyek telah dihapus.

IAM `LabRole` tidak dihapus karena merupakan bagian dari lingkungan AWS Academy Sandbox.

### Status Cleanup

Sesi AWS Academy Sandbox mengalami session timeout pada tanggal 10 Desember 2026 setelah proses implementasi, pengujian, dan pengumpulan bukti dilakukan.

Akibat berakhirnya sesi tersebut, proses cleanup manual dan verifikasi penghapusan seluruh resource belum dapat diselesaikan.

Seluruh source code, konfigurasi contoh, dokumentasi, bukti pengujian, dan video demonstrasi telah disimpan di luar lingkungan AWS Academy Sandbox.

Apabila resource masih tersedia ketika sesi lab diaktifkan kembali, prosedur cleanup dapat dilanjutkan sesuai langkah-langkah di atas.

Berakhirnya sesi sandbox tidak secara otomatis menjadi bukti bahwa seluruh resource proyek telah dihapus.

## Status Pengerjaan

- [x] Pembuatan repository
- [x] Design brief
- [x] Diagram arsitektur backend
- [x] Rencana deployment
- [x] Konfigurasi Amazon S3
- [x] Konfigurasi AWS Lambda
- [x] Konfigurasi Lambda Function URL
- [x] Implementasi REST API
- [x] Implementasi autentikasi API key
- [x] Pengujian backend (14/14)
- [x] Pengujian persistensi pada deployment sebelumnya
- [x] Pengujian keamanan
- [x] Pengujian pemulihan pada deployment sebelumnya
- [x] Dokumentasi bukti pengujian backend
- [x] Implementasi frontend HTML, CSS, dan JavaScript
- [x] Konfigurasi CORS
- [x] Integrasi frontend dengan AWS
- [x] Pengujian frontend (9/9)
- [x] Pembaruan diagram arsitektur dengan frontend
- [x] Pembaruan dokumentasi deployment
- [x] Dokumentasi CloudWatch Logs
- [x] Perekaman dan penyuntingan video demonstrasi
- [x] Pengunggahan video demonstrasi ke Google Drive
- [ ] Cleanup resource AWS (belum terverifikasi karena session timeout)

## Catatan Lingkungan

Proyek dikembangkan menggunakan AWS Academy Sandbox untuk memenuhi tugas individu mata kuliah Komputasi Awan dengan Track C (Serverless).

Karena API Gateway dan DynamoDB tidak tersedia pada lingkungan sandbox yang digunakan, arsitektur disesuaikan menggunakan AWS Lambda Function URL dan Amazon S3.

Seluruh kredensial asli harus disimpan di luar repository. File konfigurasi contoh hanya berisi placeholder.

Resource AWS bersifat sementara dan ketersediaan layanan bergantung pada status lingkungan sandbox.

Sesi deployment dan pengujian terakhir dilakukan pada tanggal 10 Desember 2026.

Apabila resource AWS sudah tidak tersedia akibat berakhirnya sesi sandbox, sistem dapat diimplementasikan kembali dengan mengikuti panduan pada [deployment/deployment-plan.md](deployment/deployment-plan.md).

Repository ini berfungsi sebagai dokumentasi akhir implementasi proyek, mencakup source code, arsitektur, konfigurasi deployment, hasil pengujian, keterbatasan sistem, serta video demonstrasi.

## Kesimpulan

Equipment Loan System telah berhasil diimplementasikan sebagai prototipe layanan peminjaman alat berbasis arsitektur serverless menggunakan AWS Lambda, Lambda Function URL, Amazon S3, dan Amazon CloudWatch Logs.

Sistem menyediakan REST API untuk operasi CRUD, autentikasi berbasis API key, validasi input, penyimpanan data persisten, serta mekanisme pemulihan data menggunakan S3 Versioning.

Integrasi frontend berbasis HTML, CSS, dan JavaScript memungkinkan pengguna mengelola inventaris dan aktivitas peminjaman melalui antarmuka web tanpa harus menjalankan request API secara manual.

Hasil pengujian menunjukkan bahwa seluruh 14 pemeriksaan otomatis backend dan 9 kategori pengujian manual frontend berhasil berdasarkan pengujian yang telah didokumentasikan.

Meskipun terdapat keterbatasan layanan pada AWS Academy Sandbox, implementasi ini menunjukkan bahwa arsitektur serverless dapat digunakan untuk membangun layanan peminjaman alat sederhana tanpa memerlukan pengelolaan server secara langsung.

Seluruh hasil implementasi, pengujian, dan dokumentasi telah disimpan dalam repository GitHub dan dilengkapi dengan video demonstrasi sebagai bagian dari dokumentasi akhir proyek.

---

<p align="center">
  <strong>Equipment Loan Serverless</strong><br>
  Powered by AWS Lambda & Amazon S3<br>
  Cloud Computing Project<br>
  Universitas Gadjah Mada
</p>
