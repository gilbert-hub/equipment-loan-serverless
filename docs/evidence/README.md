# Bukti AWS

Screenshot dan output uji dari infrastruktur AWS (sandbox Learner Lab, region `us-east-1`) untuk layanan **Equipment Loan Serverless** (`equipment-handler` + Amazon S3 `equipment-loan-gshn`).

> Function URL, API key, dan Account ID sengaja tidak dipublikasikan. Pada perintah di bawah, `$API_URL` dan `$API_KEY` adalah variabel yang diisi nilai milik sendiri.

## Daftar Bukti (Screenshot)

| File | Isi | Keterangan |
|---|---|---|
| `lambda-config.png` | Konfigurasi fungsi Lambda | Fungsi `equipment-handler` (Python 3.12, timeout 10 detik) dengan environment variable `BUCKET_NAME = equipment-loan-gshn`. |
| `function-url.png` | Function URL | Endpoint HTTPS dengan tipe autentikasi `NONE` dan metode invokasi `BUFFERED`. |
| `curl-post-create.png` | Hasil uji `POST /equipment` | Penambahan data `eq-001`, respons `201 Created`. |
| `curl-get-read.png` | Hasil uji `GET /equipment` dan `GET /equipment/{id}` | Pembacaan daftar dan detail `eq-001`, respons `200 OK`. |
| `curl-put-update.png` | Hasil uji `PUT /equipment/{id}` | Pembaruan status `eq-001` menjadi `borrowed`, respons `200 OK`. |
| `curl-delete.png` | Hasil uji `DELETE /equipment/{id}` | Penghapusan `eq-001`, respons `200 OK`. |

---

## Detail Infrastruktur & Konfigurasi

### 1. Konfigurasi AWS Lambda (`lambda-config.png`)
![Konfigurasi Lambda](./lambda-config.png)

- **Nama Fungsi:** `equipment-handler`
- **Environment Variable:** `BUCKET_NAME = equipment-loan-gshn`
- **Keterangan:** Nama bucket dibaca dari environment variable sehingga tidak ditulis keras (*hardcode*) di dalam kode sumber.

### 2. Endpoint HTTP (`function-url.png`)
![Function URL](./function-url.png)

- **Tipe Autentikasi:** `NONE`
- **Metode Invokasi:** `BUFFERED`
- **Keterangan:** Function URL membuka akses langsung ke fungsi Lambda lewat HTTPS tanpa Amazon API Gateway. Karena tipe autentikasinya `NONE`, akses dijaga di tingkat aplikasi dengan header `x-api-key`.

---

## Dokumentasi Pengujian Endpoint CRUD (`curl`)

### 1. Create — Tambah Data Peralatan (`curl-post-create.png`)
![Pengujian POST Create](./curl-post-create.png)

- **Penjelasan:** Menambahkan objek peralatan `eq-001` ke bucket S3 pada key `equipment/eq-001.json`.
- **Command:**
```bash
curl -i -X POST "$API_URL/equipment" \
  -H "Content-Type: application/json" -H "x-api-key: $API_KEY" \
  -d '{"id":"eq-001","name":"Proyektor Epson EB-X500","category":"elektronik"}'
```
- **Output:**
```http
HTTP/1.1 201 Created
Content-Type: application/json

{"id": "eq-001", "status": "available", "name": "Proyektor Epson EB-X500", "category": "elektronik"}
```
- **Keterangan:** Permintaan divalidasi oleh Lambda dan disimpan ke S3 dengan status awal otomatis `"available"`.

---

### 2. Read — Baca Daftar & Detail Peralatan (`curl-get-read.png`)
![Pengujian GET Read](./curl-get-read.png)

- **Penjelasan:** Mengambil seluruh daftar peralatan dan rincian satu peralatan berdasarkan ID.
- **Command:**
```bash
# Ambil semua peralatan
curl -i "$API_URL/equipment" -H "x-api-key: $API_KEY"

# Ambil detail peralatan eq-001
curl -i "$API_URL/equipment/eq-001" -H "x-api-key: $API_KEY"
```
- **Output:**
```http
HTTP/1.1 200 OK
Content-Type: application/json

[{"id": "eq-001", "status": "available", "name": "Proyektor Epson EB-X500", "category": "elektronik"}]
```
```http
HTTP/1.1 200 OK
Content-Type: application/json

{"id": "eq-001", "status": "available", "name": "Proyektor Epson EB-X500", "category": "elektronik"}
```
- **Keterangan:** Lambda memindai objek di bawah prefix `equipment/` dan membaca isi file JSON dari S3.

---

### 3. Update — Peminjaman Peralatan (`curl-put-update.png`)
![Pengujian PUT Update](./curl-put-update.png)

- **Penjelasan:** Mengubah status `eq-001` menjadi `borrowed` beserta peminjam dan tanggal tenggat.
- **Command:**
```bash
curl -i -X PUT "$API_URL/equipment/eq-001" \
  -H "Content-Type: application/json" -H "x-api-key: $API_KEY" \
  -d '{"status":"borrowed","borrower":"Gilbert Nainggolan","borrowed_at":"2026-11-26","due_date":"2026-11-30"}'
```
- **Output:**
```http
HTTP/1.1 200 OK
Content-Type: application/json

{"id": "eq-001", "status": "borrowed", "name": "Proyektor Epson EB-X500", "category": "elektronik", "borrower": "Gilbert Nainggolan", "borrowed_at": "2026-11-26", "due_date": "2026-11-30"}
```
- **Keterangan:** Data lama (`name`, `category`) dipertahankan, sedangkan atribut peminjaman digabungkan dan ditulis ulang ke S3.

---

### 4. Delete — Hapus Data Peralatan (`curl-delete.png`)
![Pengujian DELETE](./curl-delete.png)

- **Penjelasan:** Menghapus data peralatan `eq-001` dari daftar objek aktif di S3.
- **Command:**
```bash
curl -i -X DELETE "$API_URL/equipment/eq-001" -H "x-api-key: $API_KEY"
```
- **Output:**
```http
HTTP/1.1 200 OK
Content-Type: application/json

{"message": "Alat dihapus", "id": "eq-001"}
```
- **Keterangan:** Objek `equipment/eq-001.json` dihapus melalui handler `DELETE` pada fungsi Lambda.
