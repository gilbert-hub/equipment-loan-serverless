<h1 align="center">ARSITEKTUR LAYANAN PEMINJAMAN BARANG</h1>
<p align="center">
  <strong>Komputasi Awan · AWS Academy Sandbox · Track C (Serverless)</strong>
</p>

<p align="center">
  <strong>GILBERT S. H. NAINGGOLAN (GSHN)</strong><br>
  NIM 24/543841/TK/60447 · UGM/FT/DTETI/TIF
</p>

# Equipment Loan API

Layanan peminjaman alat berbasis serverless di AWS: mencatat alat, status ketersediaan,
dan peminjamnya lewat API HTTPS dengan operasi CRUD.

Tugas Individu Komputasi Awan (Week 12 desain dan setup, Week 14 deployment dan pengujian).

- **Video demo:** <LINK_VIDEO>
- **Bukti pengujian:** [docs/evidence/README.md](docs/evidence/README.md)
- **Design brief (desain awal):** [docs/design-brief.md](docs/design-brief.md)

## Arsitektur (as-built)

Client → Lambda Function URL → AWS Lambda → Amazon S3 (+ CloudWatch Logs)

![Arsitektur](docs/architecture.png)

| Komponen | Peran |
|---|---|
| Lambda Function URL | Endpoint HTTPS tunggal (auth type `NONE`, akses dijaga header `x-api-key`) |
| AWS Lambda `equipment-handler` | Python 3.12; memilah method dan path, validasi input, logika CRUD |
| Amazon S3 `equipment-loan-gshn` | Penyimpanan data, satu objek JSON per alat; bucket privat dengan Versioning |
| IAM `LabRole` | Execution role bawaan sandbox, memberi izin ke S3 dan CloudWatch Logs |
| Amazon CloudWatch Logs | Log eksekusi Lambda |

Seluruh layanan bersifat managed (tanpa VPC dan tanpa server yang dikelola sendiri).

### Alasan pemilihan layanan dan trade-off
- **Lambda Function URL (bukan API Gateway):** API Gateway tidak tersedia di sandbox. Function URL cukup
  untuk satu endpoint HTTPS, tetapi tidak punya routing, throttling, atau API key bawaan,
  sehingga routing dan pemeriksaan `x-api-key` dilakukan di kode Lambda.
- **S3 (bukan DynamoDB):** DynamoDB tidak tersedia di sandbox. S3 cukup untuk satu entitas
  tanpa relasi dan memberi Versioning untuk pemulihan data. Kekurangannya: tidak ada query
  atau indeks, dan daftar data dibaca objek per objek sehingga melambat pada data besar.
- **Auth type `NONE` + API key:** mudah diuji dengan `curl`. Alternatif yang lebih kuat adalah
  `AWS_IAM` atau Amazon Cognito.

## Entitas data
Equipment, disimpan sebagai objek JSON di `equipment/{id}.json`.

| Atribut | Keterangan |
|---|---|
| `id` | Pengenal unik (huruf, angka, `-`, `_`, maksimal 64 karakter); menjadi nama objek |
| `name` | Nama alat (wajib) |
| `category` | Kategori alat |
| `status` | `available` (bawaan) atau `borrowed` |
| `borrower` | Nama peminjam |
| `borrowed_at` | Tanggal pinjam |
| `due_date` | Batas tanggal kembali |

## Daftar endpoint API
Semua request wajib menyertakan header `x-api-key`.

| Method | Path | Fungsi | Status sukses | Status error |
|---|---|---|---|---|
| POST | `/equipment` | Tambah alat | 201 | 400, 401, 409 |
| GET | `/equipment` | Daftar alat | 200 | 401 |
| GET | `/equipment/{id}` | Detail alat | 200 | 400, 401, 404 |
| PUT | `/equipment/{id}` | Ubah data atau status | 200 | 400, 401, 404 |
| DELETE | `/equipment/{id}` | Hapus alat | 200 | 400, 401, 404 |

Kode 401: key salah atau tidak ada. 500: kesalahan server (pesan generik, tanpa detail internal).

## Layanan AWS yang digunakan
Amazon S3, AWS Lambda (dengan Function URL), Amazon CloudWatch Logs, dan AWS IAM (`LabRole`).
Region: `us-east-1`.

## Struktur repository
```
├── README.md
├── requirements.txt            dependensi (boto3, sudah ada di runtime Lambda)
├── .gitignore
├── lambda/
│   └── lambda_function.py      kode fungsi Lambda
├── deployment/
│   ├── deployment-plan.md      rencana deployment dan cleanup
│   └── config.example.env      contoh konfigurasi (hanya placeholder)
├── tests/
│   └── smoke_test.sh           skrip uji otomatis
└── docs/
    ├── architecture.png        diagram arsitektur
    ├── architecture.drawio     sumber diagram (draw.io)
    ├── design-brief.md         design brief
    └── evidence/               bukti pengujian dan screenshot
```

## Langkah deployment
Rincian ada di [deployment/deployment-plan.md](deployment/deployment-plan.md). Ringkasnya:

1. **S3:** buat bucket `equipment-loan-gshn` (region `us-east-1`), biarkan Block Public Access aktif,
   dan aktifkan Bucket Versioning.
2. **Lambda:** buat fungsi `equipment-handler` (Python 3.12) dengan execution role `LabRole`.
   Atur environment variable (lihat [config.example.env](deployment/config.example.env)):
   - `BUCKET_NAME=equipment-loan-gshn`
   - `API_KEY=<string acak, tidak disimpan di repository>`

   Tempel isi `lambda/lambda_function.py`, klik **Deploy**, lalu atur handler
   `lambda_function.lambda_handler` dan timeout 10 detik.
3. **Function URL:** pada tab Configuration buat Function URL dengan auth type `NONE`,
   invoke mode `BUFFERED`. Pastikan kebijakan berbasis sumber daya memuat izin
   `lambda:InvokeFunctionUrl` (auth type NONE) dan `lambda:InvokeFunction` dengan kondisi
   `lambda:InvokedViaFunctionUrl = true`.
4. **Uji:** jalankan smoke test (lihat bagian berikut).

### Menjalankan smoke test
```bash
export API_URL="<FUNCTION_URL>"   # tanpa garis miring di akhir
export API_KEY="<API_KEY>"
bash tests/smoke_test.sh
```
Skrip menjalankan 14 pemeriksaan (keamanan, CRUD, validasi, error) dan membersihkan data ujinya.
Contoh perintah `curl` per endpoint ada di [docs/evidence/README.md](docs/evidence/README.md).

## Cleanup
Dilakukan setelah bukti pengujian dan video demo selesai:
1. Lambda → Configuration → Function URL → **Delete** (endpoint publik mati).
2. **Delete function** `equipment-handler`.
3. S3 → bucket `equipment-loan-gshn` → **Empty** (menghapus semua objek, versi, dan penanda hapus),
   lalu **Delete bucket**.
4. CloudWatch → Log groups → hapus `/aws/lambda/equipment-handler`.
5. Verifikasi bahwa Lambda, S3, dan log group sudah kosong. `LabRole` adalah bagian dari
   sandbox dan tidak dihapus.

## Hasil pengujian (ringkas)
| Kategori | Hasil |
|---|---|
| Fungsional (smoke test dan CRUD) | 14 lulus, 0 gagal |
| Persistensi | Data tetap ada setelah lingkungan eksekusi Lambda dibuat ulang |
| Keamanan | 401 tanpa atau dengan key salah; S3 `AccessDenied`; input tidak valid ditolak (400) |
| Pemulihan | Data terhapus dipulihkan lewat S3 Versioning; konfigurasi salah menghasilkan 500 tertangani lalu pulih |

Detail, perintah, dan screenshot: [docs/evidence/README.md](docs/evidence/README.md).

## Status pengerjaan
- [x] Repo, design brief, dan rencana deployment
- [x] Diagram arsitektur
- [x] Deployment di AWS (bucket S3, Lambda, Function URL)
- [x] Pengujian fungsional, persistensi, keamanan, dan pemulihan
- [x] Bukti pengujian di `docs/evidence/`
- [ ] Video demo
- [ ] Cleanup resource AWS

## Catatan lingkungan dan keamanan
- Dikerjakan di sandbox AWS Academy tanpa sistem kredit. API Gateway dan DynamoDB tidak
  tersedia di sandbox ini, sehingga rancangan awal diganti dengan Function URL dan S3.
  Resource sandbox bersifat sementara.
- Tidak ada kredensial AWS, API key, maupun Function URL di repository.
  Nilai `API_KEY` hanya diatur di konsol Lambda.
