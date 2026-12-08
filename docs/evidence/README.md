# Bukti AWS dan Pengujian

Screenshot dan output pengujian untuk layanan **Equipment Loan Serverless**:
Lambda Function URL, AWS Lambda (`equipment-handler`, Python 3.12), dan Amazon S3
(`equipment-loan-gshn`), region `us-east-1`, di sandbox AWS. Pengujian dijalankan
pada 5 Desember 2026.

> Function URL, API key, dan Account ID sengaja tidak dipublikasikan. Pada perintah
> di bawah, `$API_URL` dan `$API_KEY` adalah variabel yang diisi nilai milik sendiri.
> Resource sandbox bersifat sementara dan dihapus setelah pengujian (lihat
> [deployment/deployment-plan.md](../../deployment/deployment-plan.md)).

## Ringkasan hasil

| Kategori | Skenario | Hasil |
|---|---|---|
| Fungsional | Smoke test otomatis (14 pemeriksaan) | 14 lulus, 0 gagal |
| Fungsional | CRUD: create, read (daftar dan detail), update, delete | 201, 200, 200, 200 |
| Persistensi | Data tetap ada setelah lingkungan eksekusi Lambda dibuat ulang | Lulus |
| Keamanan | Request tanpa key dan dengan key salah ditolak | 401 |
| Keamanan | Bucket S3 tidak dapat dibuka langsung dari luar | AccessDenied |
| Keamanan | Id tidak valid, status tidak valid, body bukan JSON | 400 |
| Pemulihan A | Data terhapus dipulihkan lewat S3 Versioning | Lulus |
| Pemulihan B | Konfigurasi salah menghasilkan error tertangani, lalu pulih | Lulus |

## 1. Konfigurasi infrastruktur

**Amazon S3 `equipment-loan-gshn`:** Versioning diaktifkan dan Block Public Access aktif.

![Versioning S3](./s3-versioning.png)
![Block Public Access](./sec-block-public.png)

**AWS Lambda `equipment-handler`:** execution role `LabRole`, waktu habis 10 detik,
memori awal 128 MB.

![Peran eksekusi Lambda](./lambda-config-role.png)
![Konfigurasi umum Lambda](./lambda-config-general.png)

Environment variable yang digunakan: `BUCKET_NAME` (nama bucket) dan `API_KEY`
(kunci akses; nilainya tidak dipublikasikan).

**Function URL:** auth type `NONE` dengan invoke mode `BUFFERED`. Kebijakan berbasis
sumber daya memuat dua pernyataan: `lambda:InvokeFunctionUrl` (auth type NONE) dan
`lambda:InvokeFunction` dengan kondisi `lambda:InvokedViaFunctionUrl = true`, sehingga
izin invoke hanya berlaku bila lewat Function URL. Karena auth type NONE, akses dijaga
di tingkat aplikasi dengan header `x-api-key`.

## 2. Pengujian fungsional

### 2.1 Smoke test otomatis
Skrip `tests/smoke_test.sh` menjalankan 14 pemeriksaan (keamanan, CRUD, validasi,
error, dan pembersihan data uji):

```bash
export API_URL="<FUNCTION_URL>"
export API_KEY="<API_KEY>"
bash tests/smoke_test.sh
```

Hasil: **14 lulus, 0 gagal.**

![Hasil smoke test](./smoke-test-output.png)

### 2.2 Create (`POST /equipment`)
```bash
curl -i -X POST "$API_URL/equipment" -H "Content-Type: application/json" \
  -H "x-api-key: $API_KEY" \
  -d '{"id":"eq-001","name":"Proyektor Epson EB-X500","category":"elektronik"}'
```
Hasil: `201 Created`, status awal otomatis `available`.
```json
{"id": "eq-001", "status": "available", "name": "Proyektor Epson EB-X500", "category": "elektronik"}
```
![POST create](./curl-post-create.png)

### 2.3 Read (`GET /equipment` dan `GET /equipment/{id}`)
```bash
curl -i "$API_URL/equipment" -H "x-api-key: $API_KEY"
curl -i "$API_URL/equipment/eq-001" -H "x-api-key: $API_KEY"
```
Hasil: dua kali `200 OK`; yang pertama berupa daftar berisi `eq-001`, yang kedua detail `eq-001`.

![GET read](./curl-get-read.png)

### 2.4 Update (`PUT /equipment/{id}`)
```bash
curl -i -X PUT "$API_URL/equipment/eq-001" -H "Content-Type: application/json" \
  -H "x-api-key: $API_KEY" \
  -d '{"status":"borrowed","borrower":"Gilbert Nainggolan","borrowed_at":"2026-12-05","due_date":"2026-12-12"}'
```
Hasil: `200 OK`. Atribut peminjaman digabungkan, sedangkan `name` dan `category` dipertahankan.

![PUT update](./curl-put-update.png)

### 2.5 Delete (`DELETE /equipment/{id}`)
```bash
curl -i -X DELETE "$API_URL/equipment/eq-001" -H "x-api-key: $API_KEY"
curl -i "$API_URL/equipment/eq-001" -H "x-api-key: $API_KEY"
```
Hasil: `200 OK` dengan pesan "Alat dihapus", lalu `404 Not Found` untuk permintaan berikutnya.

![DELETE](./curl-delete.png)

## 3. Uji persistensi data

Tujuan: membuktikan data disimpan di S3, bukan di Lambda.

1. Setelah create dan update, S3 menyimpan dua versi objek `equipment/eq-001.json`
   (100 B hasil create dan 188 B hasil update). Sisa dua objek `smoke-...` berasal dari smoke test.
   Pada bucket berversi, penghapusan hanya memasang penanda hapus.

   ![Objek di S3 dengan dua versi](./persist-1-s3.png)

2. Setelah konfigurasi Lambda diubah (memori 128 MB menjadi 256 MB) sehingga lingkungan
   eksekusi dibuat ulang, `GET /equipment/eq-001` tetap mengembalikan data yang sama
   (`200 OK`, status `borrowed`, 188 byte).

   ![GET setelah lingkungan dibuat ulang](./persist-2-after-redeploy.png)

## 4. Uji keamanan

### 4.1 Akses tanpa API key atau dengan key salah
```bash
curl -i "$API_URL/equipment/eq-001"
curl -i "$API_URL/equipment/eq-001" -H "x-api-key: salah"
```
Hasil: keduanya `401 Unauthorized` dengan pesan `{"message": "API key tidak valid atau tidak ada"}`.
Data tidak ikut terkirim.

![401 Unauthorized](./sec-401.png)

### 4.2 Bucket S3 tertutup untuk akses langsung
Membuka Object URL `eq-001.json` langsung di browser menghasilkan `AccessDenied`.
Data hanya dapat diakses lewat API yang dilindungi API key.

![S3 AccessDenied](./sec-s3-private.png)

### 4.3 Validasi input
Pemeriksaan dalam smoke test: id tidak valid (misalnya mengandung spasi atau tanda seru),
status di luar `available` atau `borrowed`, dan body bukan JSON semuanya ditolak dengan
`400`. Id yang sudah ada ditolak dengan `409`; id dan route yang tidak dikenal menghasilkan `404`.
Lihat [hasil smoke test](./smoke-test-output.png).

### 4.4 Kredensial
Tidak ada Access Key, Secret Key, API key, maupun Function URL di repository.
Environment variable diatur langsung di konsol Lambda. Contoh konfigurasi tersedia di
[deployment/config.example.env](../../deployment/config.example.env) (hanya placeholder).

## 5. Skenario kegagalan dan pemulihan

### 5.1 Pemulihan A: data terhapus dipulihkan dengan S3 Versioning
1. `DELETE /equipment/eq-001` menghasilkan `200 OK`, lalu `GET` menghasilkan `404`
   (lihat [bagian 2.5](#25-delete-delete-equipmentid)).
2. Di S3, objek tidak benar-benar hilang. Terpasang penanda hapus (0 B) di atas dua versi
   `eq-001.json`.

   ![Penanda hapus di S3](./recovery-a-1.png)

3. Penanda hapus dihapus. Kedua versi tetap ada dan versi terbaru (188 B) kembali aktif.

   ![Setelah penanda hapus dihapus](./recovery-a-2.png)

4. `GET /equipment/eq-001` kembali `200 OK` dengan data yang sama seperti sebelum dihapus.

   ![Data kembali lewat API](./recovery-a-3.png)

### 5.2 Pemulihan B: konfigurasi salah menghasilkan error tertangani, lalu pulih
1. Nilai `BUCKET_NAME` diubah ke nama bucket yang tidak ada.

   ![BUCKET_NAME salah](./recovery-b-config.png)

2. Request menghasilkan `500 Internal Server Error` dengan pesan generik
   `{"message": "Terjadi kesalahan pada server"}`. Detail internal (nama bucket atau
   pesan error AWS) tidak dibocorkan ke pemanggil.

   ![500 Internal Server Error](./recovery-b-500.png)

3. Nilai `BUCKET_NAME` dikembalikan ke `equipment-loan-gshn`. Request berikutnya kembali
   `200 OK` dengan data yang sama.

   ![Pulih setelah konfigurasi diperbaiki](./recovery-b-ok.png)

## 6. Catatan
- Function URL memakai auth type `NONE`. Perlindungan dilakukan di tingkat aplikasi
  dengan API key. Alternatif yang lebih kuat adalah `AWS_IAM` atau Amazon Cognito.
- Penyimpanan berbasis objek S3 cocok untuk data kecil. Untuk kebutuhan query dan
  konkurensi yang lebih tinggi, DynamoDB akan lebih sesuai, tetapi tidak tersedia di sandbox
  yang digunakan.
- Seluruh resource AWS dihapus setelah bukti dan video demo selesai
  (langkah cleanup ada di `deployment/deployment-plan.md`).
  