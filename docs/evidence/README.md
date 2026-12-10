# Bukti AWS dan Pengujian

Screenshot dan output pengujian untuk layanan **Equipment Loan Serverless**:
Lambda Function URL, AWS Lambda (`equipment-handler`, Python 3.12), Amazon S3
(`equipment-loan-gshn`), dan Amazon CloudWatch Logs, region `us-east-1`,
di lingkungan AWS Academy Sandbox.

Sistem juga dilengkapi frontend berbasis HTML, CSS, dan JavaScript yang
berkomunikasi dengan backend AWS melalui HTTPS menggunakan Fetch API.

| Keterangan | Informasi |
|---|---|
| Pengujian deployment awal | 5 Desember 2026 |
| Deployment dan pengujian terakhir | 10 Desember 2026 |
| AWS Region | `us-east-1` |
| Track | Track C (Serverless) |
| Lingkungan | AWS Academy Sandbox |

> Function URL, API key, dan Account ID tidak dipublikasikan secara sengaja.
> Pada perintah di bawah, `$API_URL` dan `$API_KEY` adalah variabel yang diisi
> dengan nilai milik sendiri.
>
> Resource sandbox bersifat sementara dan ketersediaannya bergantung pada
> status sesi AWS Academy Sandbox.

## Ringkasan hasil

| Kategori | Skenario | Hasil |
|---|---|---|
| Fungsional | Smoke test otomatis (14 pemeriksaan) | 14 lulus, 0 gagal |
| Fungsional | CRUD: create, read (daftar dan detail), update, delete | 201, 200, 200, 200 |
| Frontend | Integrasi frontend dengan backend AWS | Lulus |
| Frontend | Pengujian manual frontend (9 kategori) | 9/9 berhasil |
| Persistensi | Data tetap ada setelah lingkungan eksekusi Lambda dibuat ulang | Lulus |
| Keamanan | Request tanpa key dan dengan key salah ditolak | 401 |
| Keamanan | Bucket S3 tidak dapat dibuka langsung tanpa otorisasi | AccessDenied |
| Keamanan | ID tidak valid, status tidak valid, body bukan JSON | 400 |
| Pemulihan A | Data terhapus dipulihkan lewat S3 Versioning | Lulus |
| Pemulihan B | Konfigurasi salah menghasilkan error tertangani, lalu pulih | Lulus |
| Monitoring | Pencatatan eksekusi Lambda melalui CloudWatch Logs | Berhasil |

Pengujian persistensi dan pemulihan merujuk pada bukti pengujian deployment
sebelumnya. Deployment terakhir mencakup pengujian backend, integrasi frontend,
dan dokumentasi monitoring melalui Amazon CloudWatch Logs.

## 1. Konfigurasi infrastruktur

### 1.1 Amazon S3

**Amazon S3 `equipment-loan-gshn`:** Versioning diaktifkan dan Block Public Access aktif.

| Konfigurasi | Nilai |
|---|---|
| Bucket Name | `equipment-loan-gshn` |
| Region | `us-east-1` |
| Bucket Versioning | Enabled |
| Block Public Access | Enabled |
| Penyimpanan | Satu objek JSON per alat |

![Versioning S3](./s3-versioning.png)

![Block Public Access](./sec-block-public.png)

### 1.2 AWS Lambda

**AWS Lambda `equipment-handler`:** execution role `LabRole`, timeout 10 detik,
dan memori awal 128 MB.

| Konfigurasi | Nilai |
|---|---|
| Function Name | `equipment-handler` |
| Runtime | Python 3.12 |
| Execution Role | LabRole |
| Handler | `lambda_function.lambda_handler` |
| Timeout | 10 seconds |
| Initial Memory | 128 MB |

![Peran eksekusi Lambda](./lambda-config-role.png)

![Konfigurasi umum Lambda](./lambda-config-general.png)

Environment variable yang digunakan:

- `BUCKET_NAME`: nama bucket Amazon S3.
- `API_KEY`: kunci akses API yang nilainya tidak dipublikasikan.

### 1.3 Lambda Function URL

Function URL menggunakan auth type `NONE` dengan invoke mode `BUFFERED`.

Kebijakan berbasis sumber daya memuat dua pernyataan:

- `lambda:InvokeFunctionUrl` dengan auth type `NONE`.
- `lambda:InvokeFunction` dengan kondisi `lambda:InvokedViaFunctionUrl = true`.

Kondisi tersebut membatasi izin invoke publik yang diberikan oleh pernyataan
tersebut agar hanya berlaku melalui Function URL.

Karena auth type menggunakan `NONE`, akses terhadap operasi API dijaga di tingkat
aplikasi melalui pemeriksaan header `x-api-key` pada AWS Lambda.

### 1.4 Cross-Origin Resource Sharing (CORS)

CORS diaktifkan pada Lambda Function URL agar frontend yang dijalankan secara
lokal dapat berkomunikasi dengan backend AWS melalui browser.

| Konfigurasi | Nilai |
|---|---|
| Allow Origins | `*` |
| Allow Headers | `content-type`, `x-api-key` |
| Allow Methods | GET, POST, PUT, PATCH, DELETE |
| Allow Credentials | Disabled |
| Max Age | 3600 seconds |

Method PATCH diizinkan pada konfigurasi CORS, tetapi tidak diimplementasikan
sebagai endpoint backend.

CORS tidak menggantikan autentikasi API key. Konfigurasi origin `*` digunakan
untuk kebutuhan prototipe dan pengujian pada lingkungan sandbox.

## 2. Pengujian fungsional

### 2.1 Smoke test otomatis

Skrip `tests/smoke_test.sh` menjalankan 14 pemeriksaan yang mencakup keamanan,
CRUD, validasi input, penanganan error, dan pembersihan data uji.

Jalankan melalui Git Bash dari direktori utama repository:

```bash
export API_URL="<FUNCTION_URL>"
export API_KEY="<API_KEY>"

bash tests/smoke_test.sh
```

Function URL dimasukkan tanpa garis miring pada bagian akhir.

Hasil: **14 lulus, 0 gagal.**

![Hasil smoke test](./smoke-test-output.png)

Pengujian otomatis memastikan bahwa backend dapat menjalankan operasi utama
dan memberikan HTTP status code yang sesuai untuk berbagai kondisi request.

Smoke test juga berhasil dijalankan kembali pada deployment terakhir dengan
hasil 14 pemeriksaan lulus dan 0 gagal.

### 2.2 Create (`POST /equipment`)

```bash
curl -i -X POST "$API_URL/equipment" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $API_KEY" \
  -d '{"id":"eq-001","name":"Proyektor Epson EB-X500","category":"elektronik"}'
```

Hasil: `201 Created`, status awal otomatis `available`.

```json
{
  "id": "eq-001",
  "status": "available",
  "name": "Proyektor Epson EB-X500",
  "category": "elektronik"
}
```

![POST create](./curl-post-create.png)

### 2.3 Read (`GET /equipment` dan `GET /equipment/{id}`)

```bash
curl -i "$API_URL/equipment" \
  -H "x-api-key: $API_KEY"

curl -i "$API_URL/equipment/eq-001" \
  -H "x-api-key: $API_KEY"
```

Hasil: dua kali `200 OK`. Request pertama menghasilkan daftar alat yang
berisi `eq-001`, sedangkan request kedua menghasilkan detail `eq-001`.

![GET read](./curl-get-read.png)

### 2.4 Update (`PUT /equipment/{id}`)

```bash
curl -i -X PUT "$API_URL/equipment/eq-001" \
  -H "Content-Type: application/json" \
  -H "x-api-key: $API_KEY" \
  -d '{"status":"borrowed","borrower":"Gilbert Nainggolan","borrowed_at":"2026-12-05","due_date":"2026-12-12"}'
```

Hasil: `200 OK`. Atribut peminjaman digabungkan dengan data sebelumnya,
sedangkan atribut `name` dan `category` tetap dipertahankan.

![PUT update](./curl-put-update.png)

### 2.5 Delete (`DELETE /equipment/{id}`)

```bash
curl -i -X DELETE "$API_URL/equipment/eq-001" \
  -H "x-api-key: $API_KEY"

curl -i "$API_URL/equipment/eq-001" \
  -H "x-api-key: $API_KEY"
```

Hasil: `200 OK` dengan pesan "Alat dihapus", kemudian `404 Not Found`
untuk permintaan berikutnya.

![DELETE](./curl-delete.png)

Karena S3 Versioning diaktifkan, penghapusan melalui API menghasilkan
delete marker. Versi objek sebelumnya masih dapat tersedia untuk
keperluan pemulihan data.

## 3. Uji persistensi data

Tujuan: membuktikan bahwa data disimpan secara persisten pada Amazon S3,
bukan pada lingkungan eksekusi sementara AWS Lambda.

Pengujian berikut dilakukan pada deployment sebelumnya.

1. Setelah create dan update, S3 menyimpan dua versi objek
   `equipment/eq-001.json` (100 B hasil create dan 188 B hasil update).

   Sisa dua objek `smoke-...` berasal dari smoke test. Pada bucket dengan
   Versioning aktif, penghapusan objek biasa memasang delete marker.

   ![Objek di S3 dengan dua versi](./persist-1-s3.png)

2. Setelah konfigurasi Lambda diubah dari memori 128 MB menjadi 256 MB
   sehingga lingkungan eksekusi dibuat ulang, `GET /equipment/eq-001`
   tetap mengembalikan data yang sama.

   Hasil: `200 OK`, status `borrowed`, dengan ukuran objek 188 byte.

   ![GET setelah lingkungan dibuat ulang](./persist-2-after-redeploy.png)

### Kesimpulan pengujian persistensi

Perubahan konfigurasi dan pembuatan ulang lingkungan eksekusi Lambda tidak
menghilangkan data yang tersimpan pada Amazon S3.

Pemisahan antara komponen komputasi dan penyimpanan memungkinkan backend
Lambda beroperasi tanpa menyimpan state inventaris secara permanen pada
lingkungan eksekusinya.

## 4. Uji keamanan

### 4.1 Akses tanpa API key atau dengan key salah

```bash
curl -i "$API_URL/equipment/eq-001"

curl -i "$API_URL/equipment/eq-001" \
  -H "x-api-key: salah"
```

Hasil: keduanya menghasilkan `401 Unauthorized` dengan pesan:

```json
{
  "message": "API key tidak valid atau tidak ada"
}
```

Data inventaris tidak ikut dikirimkan kepada pemanggil yang tidak
memiliki API key yang valid.

![401 Unauthorized](./sec-401.png)

### 4.2 Bucket S3 tertutup untuk akses langsung

Membuka Object URL `eq-001.json` secara langsung melalui browser tanpa
otorisasi menghasilkan `AccessDenied`.

Frontend tidak memiliki akses langsung terhadap Amazon S3. Operasi
inventaris dilakukan melalui API yang dilindungi API key.

AWS Lambda mengakses bucket menggunakan IAM execution role `LabRole`.

![S3 AccessDenied](./sec-s3-private.png)

### 4.3 Validasi input

Pemeriksaan validasi input dilakukan melalui smoke test otomatis.

| Skenario | HTTP Status Code |
|---|---|
| ID mengandung karakter yang tidak valid | 400 Bad Request |
| Status di luar `available` atau `borrowed` | 400 Bad Request |
| Request body bukan JSON yang valid | 400 Bad Request |
| ID alat sudah digunakan | 409 Conflict |
| ID alat tidak ditemukan | 404 Not Found |
| Route tidak dikenal | 404 Not Found |
| API key tidak valid atau tidak tersedia | 401 Unauthorized |

Lihat [hasil smoke test](./smoke-test-output.png).

### 4.4 Kredensial

Kredensial asli tidak ditanamkan pada source code frontend maupun file
konfigurasi contoh.

Environment variable diatur langsung melalui konsol AWS Lambda.

Contoh konfigurasi tersedia pada:

[deployment/config.example.env](../../deployment/config.example.env)

File tersebut hanya berisi placeholder.

API key dan Function URL dimasukkan oleh pengguna melalui konfigurasi
frontend atau environment variable pada terminal.

Kredensial asli tidak boleh dimasukkan ke repository. API key yang pernah
terekspos sebaiknya diganti.

### 4.5 Keamanan frontend

Frontend menggunakan beberapa mekanisme keamanan dasar:

- Komunikasi dengan backend melalui HTTPS.
- Penyertaan header `x-api-key` pada request API.
- Penyamaran Function URL dan API key pada antarmuka.
- Tidak menyimpan kredensial asli secara hardcoded pada source code.
- Penanganan respons kesalahan dari backend.

Penyamaran kredensial pada antarmuka hanya melindungi tampilan dari
pengamatan langsung. Mekanisme tersebut tidak mengenkripsi input maupun
menyembunyikan kredensial dari Developer Tools browser.

Penggunaan satu API key bersama merupakan mekanisme keamanan sederhana
untuk prototipe akademik dan belum menyediakan autentikasi pengguna
individual maupun pembagian hak akses.

## 5. Skenario kegagalan dan pemulihan

Pengujian berikut merujuk pada dokumentasi deployment sebelumnya.

### 5.1 Pemulihan A: data terhapus dipulihkan dengan S3 Versioning

Tujuan: membuktikan bahwa data yang terhapus melalui API dapat dipulihkan
menggunakan versi objek yang masih tersedia pada Amazon S3.

1. `DELETE /equipment/eq-001` menghasilkan `200 OK`, kemudian `GET`
   menghasilkan `404`.

   Lihat [bagian pengujian DELETE](#25-delete-delete-equipmentid).

2. Di S3, objek tidak benar-benar hilang secara permanen. Terpasang
   delete marker (0 B) di atas dua versi `eq-001.json`.

   ![Penanda hapus di S3](./recovery-a-1.png)

3. Delete marker dihapus. Kedua versi tetap tersedia dan versi terbaru
   (188 B) kembali aktif.

   ![Setelah penanda hapus dihapus](./recovery-a-2.png)

4. `GET /equipment/eq-001` kembali menghasilkan `200 OK` dengan data
   yang sama seperti sebelum dihapus.

   ![Data kembali lewat API](./recovery-a-3.png)

**Hasil pengujian: LULUS.**

S3 Versioning memungkinkan pemulihan objek selama versi sebelumnya
masih tersedia dan belum dihapus secara permanen.

### 5.2 Pemulihan B: konfigurasi salah menghasilkan error tertangani, lalu pulih

Tujuan: membuktikan bahwa backend dapat menangani kesalahan konfigurasi
tanpa membocorkan informasi internal kepada pemanggil API.

1. Nilai `BUCKET_NAME` diubah menjadi nama bucket yang tidak ada.

   ![BUCKET_NAME salah](./recovery-b-config.png)

2. Request menghasilkan `500 Internal Server Error` dengan pesan generik:

   ```json
   {
     "message": "Terjadi kesalahan pada server"
   }
   ```

   Detail internal seperti nama bucket dan pesan error AWS tidak
   dibocorkan kepada pemanggil API.

   ![500 Internal Server Error](./recovery-b-500.png)

3. Nilai `BUCKET_NAME` dikembalikan menjadi `equipment-loan-gshn`.

   Request berikutnya kembali menghasilkan `200 OK` dengan data yang sama.

   ![Pulih setelah konfigurasi diperbaiki](./recovery-b-ok.png)

**Hasil pengujian: LULUS.**

### Kesimpulan pengujian pemulihan

Sistem memiliki mekanisme pemulihan data melalui S3 Versioning dan
penanganan kesalahan konfigurasi melalui respons HTTP yang sesuai.

Mekanisme tersebut membantu meningkatkan recoverability prototipe,
tetapi belum menggantikan strategi backup dan disaster recovery yang
menyeluruh.

## 6. Pengujian frontend

Frontend Equipment Loan System diimplementasikan menggunakan HTML5,
CSS3, dan Vanilla JavaScript tanpa framework tambahan.

Frontend dijalankan secara lokal menggunakan ekstensi Live Server
pada Visual Studio Code.

Backend tetap berjalan pada AWS Lambda dan Amazon S3.

### 6.1 Lingkungan pengujian

| Komponen | Keterangan |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Development Server | Live Server |
| Browser | Web browser lokal |
| Komunikasi API | Fetch API |
| Protokol backend | HTTPS |
| Autentikasi | Header `x-api-key` |
| Backend | AWS Lambda Function URL |
| Penyimpanan | Amazon S3 |

Contoh alamat frontend lokal:

```text
http://127.0.0.1:5500/frontend/index.html
```

### 6.2 Skenario pengujian frontend

| No. | Skenario | Hasil yang diharapkan | Hasil |
|---|---|---|---|
| 1 | Connect to AWS | Frontend berhasil terhubung ke backend | PASSED |
| 2 | Read Equipment | Daftar alat ditampilkan dari Amazon S3 melalui API | PASSED |
| 3 | Add Equipment | Data alat baru berhasil ditambahkan | PASSED |
| 4 | Edit Equipment | Informasi alat berhasil diperbarui | PASSED |
| 5 | Borrow Equipment | Status dan informasi peminjaman diperbarui | PASSED |
| 6 | Return Equipment | Status alat kembali menjadi tersedia | PASSED |
| 7 | Delete Equipment | Alat dihapus dari daftar inventaris | PASSED |
| 8 | Search & Filter | Data ditampilkan sesuai pencarian dan filter | PASSED |
| 9 | Refresh | Data inventaris dimuat ulang dari backend | PASSED |

**Total pengujian frontend: 9/9 kategori berhasil.**

Hasil tersebut merupakan hasil pengujian manual yang didokumentasikan
pada proyek, bukan hasil automated frontend testing.

### 6.3 Integrasi frontend dan backend

Frontend mengirimkan request HTTPS melalui Fetch API menuju Lambda
Function URL.

AWS Lambda melakukan pemeriksaan API key, validasi input, dan operasi
penyimpanan pada Amazon S3.

Respons JSON dari backend kemudian digunakan oleh frontend untuk
memperbarui dashboard, daftar inventaris, dan notifikasi pengguna.

Frontend tidak berkomunikasi langsung dengan Amazon S3.

### 6.4 Bukti demonstrasi frontend

Demonstrasi antarmuka dan integrasi frontend dengan backend AWS
tersedia pada video demonstrasi proyek:

[Video Demonstrasi Equipment Loan System](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing)

Dokumentasi frontend dan cara menjalankannya tersedia pada
[README utama](../../README.md).

## 7. Monitoring menggunakan Amazon CloudWatch Logs

Amazon CloudWatch Logs digunakan untuk mencatat aktivitas eksekusi
AWS Lambda dan membantu proses monitoring serta troubleshooting.

Dokumentasi monitoring berikut diperoleh pada deployment terakhir,
10 Desember 2026.

### 7.1 Log group AWS Lambda

Log eksekusi fungsi `equipment-handler` tersedia pada log group:

```text
/aws/lambda/equipment-handler
```

AWS Lambda menghasilkan log eksekusi yang dapat digunakan untuk
mengamati aktivitas fungsi dan informasi performa.

Informasi log meliputi:

- `INIT_START`: proses inisialisasi runtime.
- `START`: awal eksekusi request.
- Request HTTP dan endpoint yang diakses.
- `END`: akhir eksekusi request.
- `REPORT`: ringkasan performa dan penggunaan resource.
- Informasi error apabila terjadi kegagalan eksekusi.

### 7.2 Bukti eksekusi Lambda

Screenshot berikut menunjukkan salah satu hasil eksekusi AWS Lambda
ketika menerima request `GET /equipment`.

![CloudWatch Execution Log](./cloudwatch-execution-log.png)

### 7.3 Hasil monitoring

Berdasarkan log eksekusi tersebut, diperoleh informasi berikut:

| Parameter | Hasil |
|---|---|
| Lambda Function | `equipment-handler` |
| Runtime | Python 3.12 |
| HTTP Method | GET |
| Endpoint | `/equipment` |
| Duration | 629.65 ms |
| Billed Duration | 1070 ms |
| Memory Size | 128 MB |
| Max Memory Used | 93 MB |
| Init Duration | 440.10 ms |

### 7.4 Analisis hasil monitoring

#### Duration

Duration sebesar 629.65 ms menunjukkan waktu yang diperlukan oleh
fungsi Lambda untuk menjalankan proses eksekusi request tersebut.

#### Billed Duration

Billed Duration sebesar 1070 ms menunjukkan durasi yang diperhitungkan
untuk penagihan komputasi AWS Lambda pada eksekusi tersebut.

#### Memory Size

Memory Size sebesar 128 MB menunjukkan kapasitas memori yang
dialokasikan untuk fungsi AWS Lambda.

#### Max Memory Used

Max Memory Used sebesar 93 MB menunjukkan penggunaan memori maksimum
yang dilaporkan oleh AWS Lambda.

Persentase penggunaan memori terhadap kapasitas yang dialokasikan:

```text
Memory utilization = (93 / 128) × 100%
                   = 72.66%
```

Sisa kapasitas memori berdasarkan laporan tersebut adalah:

```text
128 MB - 93 MB = 35 MB
```

Pada eksekusi yang diamati, penggunaan memori masih berada di bawah
kapasitas memori yang dialokasikan.

Hasil satu eksekusi ini belum cukup untuk menyimpulkan bahwa konfigurasi
128 MB merupakan konfigurasi memori yang optimal.

#### Init Duration dan Cold Start

Init Duration sebesar 440.10 ms menunjukkan adanya proses inisialisasi
lingkungan eksekusi Lambda sebelum fungsi menangani request.

Kondisi tersebut dikenal sebagai cold start.

Perkiraan total durasi inisialisasi dan eksekusi:

```text
Init Duration + Duration
= 440.10 ms + 629.65 ms
= 1069.75 ms
```

Nilai tersebut konsisten dengan Billed Duration sebesar 1070 ms yang
tercatat pada laporan eksekusi tersebut.

Cold start merupakan salah satu karakteristik komputasi serverless
yang dapat menambah latensi ketika lingkungan eksekusi baru perlu
diinisialisasi.

### 7.5 Manfaat monitoring

Amazon CloudWatch Logs membantu proses:

- Verifikasi bahwa AWS Lambda menerima dan menjalankan request.
- Identifikasi HTTP method dan endpoint yang diakses.
- Pengamatan durasi eksekusi fungsi.
- Pengamatan penggunaan memori.
- Identifikasi cold start.
- Troubleshooting kesalahan konfigurasi.
- Identifikasi kegagalan akses Amazon S3.
- Analisis awal performa backend.

### 7.6 Keterbatasan monitoring

Monitoring pada proyek ini berfokus pada pencatatan dan pemeriksaan
log eksekusi AWS Lambda.

Belum dilakukan:

- Konfigurasi CloudWatch Alarm.
- Pembuatan dashboard monitoring khusus.
- Load testing.
- Concurrency testing.
- Analisis rata-rata latensi dari sejumlah besar request.
- Analisis persentil latensi seperti P95 dan P99.
- Optimasi konfigurasi memori berdasarkan benchmark.

Hasil monitoring yang ditampilkan merupakan contoh satu eksekusi
Lambda dan tidak merepresentasikan performa rata-rata sistem.

**Hasil verifikasi monitoring: BERHASIL.**

## 8. Daftar bukti pengujian

Seluruh screenshot bukti konfigurasi dan pengujian disimpan pada
direktori `docs/evidence/`.

| No. | Nama File | Keterangan |
|---|---|---|
| 1 | [s3-versioning.png](./s3-versioning.png) | Konfigurasi S3 Versioning |
| 2 | [sec-block-public.png](./sec-block-public.png) | Konfigurasi S3 Block Public Access |
| 3 | [lambda-config-role.png](./lambda-config-role.png) | Konfigurasi IAM execution role Lambda |
| 4 | [lambda-config-general.png](./lambda-config-general.png) | Konfigurasi umum AWS Lambda |
| 5 | [smoke-test-output.png](./smoke-test-output.png) | Hasil smoke test otomatis |
| 6 | [curl-post-create.png](./curl-post-create.png) | Pengujian Create |
| 7 | [curl-get-read.png](./curl-get-read.png) | Pengujian Read |
| 8 | [curl-put-update.png](./curl-put-update.png) | Pengujian Update |
| 9 | [curl-delete.png](./curl-delete.png) | Pengujian Delete |
| 10 | [persist-1-s3.png](./persist-1-s3.png) | Bukti penyimpanan dan versi objek S3 |
| 11 | [persist-2-after-redeploy.png](./persist-2-after-redeploy.png) | Bukti persistensi setelah lingkungan Lambda dibuat ulang |
| 12 | [sec-401.png](./sec-401.png) | Pengujian autentikasi API key |
| 13 | [sec-s3-private.png](./sec-s3-private.png) | Bukti penolakan akses langsung S3 |
| 14 | [recovery-a-1.png](./recovery-a-1.png) | Delete marker pada objek S3 |
| 15 | [recovery-a-2.png](./recovery-a-2.png) | Pemulihan versi objek S3 |
| 16 | [recovery-a-3.png](./recovery-a-3.png) | Data berhasil diakses kembali melalui API |
| 17 | [recovery-b-config.png](./recovery-b-config.png) | Simulasi kesalahan konfigurasi |
| 18 | [recovery-b-500.png](./recovery-b-500.png) | Respons HTTP 500 yang tertangani |
| 19 | [recovery-b-ok.png](./recovery-b-ok.png) | Sistem pulih setelah konfigurasi diperbaiki |
| 20 | [cloudwatch-execution-log.png](./cloudwatch-execution-log.png) | Bukti eksekusi dan monitoring AWS Lambda |

**Total screenshot bukti: 20 file.**

Bukti pengujian frontend juga didokumentasikan melalui video demonstrasi.

## 9. Video demonstrasi

Video demonstrasi merupakan dokumentasi tambahan yang menjelaskan
implementasi dan hasil pengujian Equipment Loan System.

**[Tonton Video Demonstrasi Equipment Loan System](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing)**

| Keterangan | Informasi |
|---|---|
| Durasi | Sekitar 4 menit 54 detik |
| Resolusi | Full HD (1920 × 1080) |
| Format | MP4 |
| Penyimpanan | Google Drive |

Video mencakup pembahasan arsitektur, pemilihan layanan AWS,
implementasi backend, demonstrasi frontend, pengujian API, keamanan,
persistensi, pemulihan data, monitoring, dan keterbatasan sistem.

Video disusun menggunakan rekaman layar implementasi, dokumentasi
proyek, bukti pengujian, serta narasi penjelasan.

## 10. Status cleanup resource AWS

Cleanup resource AWS direncanakan setelah seluruh proses implementasi,
pengujian, pengumpulan bukti, dan perekaman demonstrasi selesai.

Sesi AWS Academy Sandbox mengalami session timeout pada tanggal
10 Desember 2026.

Akibat berakhirnya sesi tersebut, cleanup manual dan verifikasi
penghapusan seluruh resource belum dapat diselesaikan.

| Resource | Status Cleanup |
|---|---|
| Lambda Function URL | Belum terverifikasi |
| AWS Lambda `equipment-handler` | Belum terverifikasi |
| Amazon S3 `equipment-loan-gshn` | Belum terverifikasi |
| CloudWatch Log Group | Belum terverifikasi |
| IAM `LabRole` | Tidak dihapus |

IAM `LabRole` tidak dihapus karena merupakan bagian dari lingkungan
AWS Academy Sandbox.

Berakhirnya sesi sandbox tidak secara otomatis menjadi bukti bahwa
seluruh resource proyek telah dihapus.

Apabila resource masih tersedia ketika sesi lab diaktifkan kembali,
cleanup dapat dilanjutkan sesuai prosedur pada:

[deployment/deployment-plan.md](../../deployment/deployment-plan.md)

Seluruh source code, konfigurasi contoh, dokumentasi, bukti pengujian,
dan video demonstrasi telah disimpan di luar lingkungan sandbox.

## 11. Catatan

- Function URL menggunakan auth type `NONE`. Perlindungan operasi API
  dilakukan di tingkat aplikasi melalui API key.
- Alternatif autentikasi yang lebih kuat adalah `AWS_IAM` atau Amazon
  Cognito melalui API Gateway.
- Penyimpanan berbasis objek S3 cocok untuk prototipe dengan jumlah
  data yang relatif kecil.
- Untuk kebutuhan query, indexing, transaksi, dan konkurensi yang
  lebih tinggi, Amazon DynamoDB dapat menjadi alternatif.
- API Gateway dan DynamoDB tidak tersedia pada lingkungan sandbox
  yang digunakan.
- Frontend masih dijalankan secara lokal menggunakan Live Server.
- CORS dengan origin `*` digunakan untuk kebutuhan pengujian dan
  sebaiknya dibatasi pada lingkungan produksi.
- CloudWatch Logs digunakan sebagai mekanisme monitoring dasar.
- S3 Versioning membantu pemulihan objek, tetapi tidak menggantikan
  strategi backup dan disaster recovery secara menyeluruh.
- Pengujian persistensi dan pemulihan merujuk pada deployment sebelumnya.
- Pengujian terakhir mencakup backend, integrasi frontend, dan monitoring.
- Pengujian belum mencakup load testing, concurrency testing, maupun
  audit keamanan secara menyeluruh.
- Resource AWS Academy Sandbox bersifat sementara.
- Cleanup manual belum terverifikasi akibat session timeout.
- Seluruh hasil pengujian ditujukan untuk evaluasi prototipe akademik,
  bukan sebagai sertifikasi kesiapan sistem produksi.

## 12. Kesimpulan

Berdasarkan hasil pengujian yang telah didokumentasikan, Equipment Loan
Serverless berhasil diimplementasikan sebagai prototipe layanan
peminjaman alat berbasis arsitektur serverless.

Backend berhasil menjalankan 14 pemeriksaan otomatis dengan hasil
14 lulus dan 0 gagal. Frontend juga berhasil menjalankan 9 kategori
pengujian manual berdasarkan hasil pengujian yang didokumentasikan.

Pengujian menunjukkan bahwa sistem dapat menjalankan operasi CRUD,
memvalidasi input, memeriksa API key, menyimpan data secara persisten,
serta menangani skenario kegagalan dan pemulihan.

Amazon CloudWatch Logs berhasil digunakan untuk mengamati eksekusi
AWS Lambda, durasi eksekusi, penggunaan memori, dan proses inisialisasi
lingkungan eksekusi.

Seluruh bukti konfigurasi, hasil pengujian, dan dokumentasi monitoring
disimpan dalam repository GitHub dan dilengkapi dengan video
demonstrasi proyek.

## Dokumentasi terkait

- [README Utama](../../README.md)
- [Design Brief](../design-brief.md)
- [Design Brief PDF](../543841_GSHN_DesignBrief_CC.pdf)
- [Diagram Arsitektur](../architecture.png)
- [Deployment Plan](../../deployment/deployment-plan.md)
- [Contoh Konfigurasi](../../deployment/config.example.env)
- [Smoke Test Script](../../tests/smoke_test.sh)
- [Video Demonstrasi](https://drive.google.com/file/d/1VWYgPxzGKb9UhgNR2k-9mW61q2AAokYF/view?usp=sharing)

---

<p align="center">
  <strong>Equipment Loan Serverless — Testing & Evidence</strong><br>
  AWS Lambda · Amazon S3 · Amazon CloudWatch Logs<br>
  Cloud Computing Project<br>
  Universitas Gadjah Mada
</p>
