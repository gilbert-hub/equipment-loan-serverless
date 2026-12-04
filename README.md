<h1 align="center">ARSITEKTUR LAYANAN PEMINJAMAN BARANG</h1>
<p align="center">
  <strong>Komputasi Awan · AWS Learner Lab · Track C</strong>
</p>

<p align="center">
  <strong>GILBERT S. H. NAINGGOLAN (GSHN)</strong><br>
  NIM 24/543841/TK/60447 · UGM/FT/DTETI/TIF
</p>

# Equipment Loan

Aplikasi peminjaman alat berbasis serverless di AWS.
Track C (Serverless) - Tugas Individu Komputasi Awan, Week 12.

## Use case
Peminjaman alat: mencatat alat, status ketersediaan, dan peminjamnya.

## Arsitektur
Client → Lambda Function URL → Lambda → S3 (+ CloudWatch Logs)

![Arsitektur](docs/architecture.png)

Detail desain: [docs/design-brief.md](docs/design-brief.md)

## Entitas
Equipment: id, name, category, status, borrower, borrowed_at, due_date

Setiap alat disimpan sebagai satu objek JSON di S3 dengan key `equipment/{id}.json`.

## Endpoint CRUD
| Method | Path | Fungsi |
|---|---|---|
| POST | /equipment | Tambah alat |
| GET | /equipment | Daftar alat |
| GET | /equipment/{id} | Detail alat |
| PUT | /equipment/{id} | Ubah data/status |
| DELETE | /equipment/{id} | Hapus alat |

## Struktur repository
```
├── README.md
├── docs/            diagram arsitektur, design brief, bukti AWS
├── lambda/          kode fungsi Lambda
└── deployment/      rencana deployment
```

## Rencana deployment
Lihat [deployment/deployment-plan.md](deployment/deployment-plan.md)

## Cara mereproduksi
Langkah lengkap beserta cleanup ada di [deployment/deployment-plan.md](deployment/deployment-plan.md). Ringkasnya:
1. Buat bucket S3 (region `us-east-1`) dengan Block Public Access dan Versioning aktif.
2. Buat fungsi Lambda dari `lambda/lambda_function.py` dengan role `LabRole`,
   handler `lambda_function.lambda_handler`, timeout 10 detik, dan environment variable
   `BUCKET_NAME=<nama-bucket>` serta `API_KEY=<string-acak>`.
3. Aktifkan Function URL (Auth type: `NONE`; akses dijaga lewat header `x-api-key`).
4. Uji dengan `curl` (contoh di bawah).

## Contoh pengujian
Function URL bersifat sementara dan tidak dipublikasikan di repository.
Isi variabel berikut dengan nilai milikmu sendiri (URL tanpa garis miring di akhir).

```bash
export API_URL="<FUNCTION_URL>"
export API_KEY="<API_KEY>"

# Create
curl -i -X POST "$API_URL/equipment" \
  -H "Content-Type: application/json" -H "x-api-key: $API_KEY" \
  -d '{"id":"eq-001","name":"Proyektor Epson EB-X500","category":"elektronik"}'

# Read (daftar dan detail)
curl -i "$API_URL/equipment" -H "x-api-key: $API_KEY"
curl -i "$API_URL/equipment/eq-001" -H "x-api-key: $API_KEY"

# Update
curl -i -X PUT "$API_URL/equipment/eq-001" \
  -H "Content-Type: application/json" -H "x-api-key: $API_KEY" \
  -d '{"status":"borrowed","borrower":"Gilbert Nainggolan","borrowed_at":"2026-11-26","due_date":"2026-11-30"}'

# Delete
curl -i -X DELETE "$API_URL/equipment/eq-001" -H "x-api-key: $API_KEY"
```

Hasil pengujian lengkap dapat dilihat di [docs/evidence/README.md](docs/evidence/README.md).

## Status
- [x] Repo dibuat
- [x] Design brief
- [x] Rencana deployment
- [x] Diagram arsitektur diunggah
- [x] Bucket S3 (`equipment-loan-gshn`)
- [x] Lambda (`equipment-handler`)
- [x] Function URL
- [x] Bukti uji koneksi ([docs/evidence/](docs/evidence/README.md))

## Catatan keamanan
Tidak ada kredensial AWS (Access Key maupun Secret Key) di repository ini.
