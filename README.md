# POS Minuman

Aplikasi kasir minuman mobile-first untuk UMKM dengan Next.js 15, TypeScript, TailwindCSS, Firebase Auth, Firestore realtime listeners, Recharts, dan komponen bergaya shadcn/ui.

## Setup Firebase

1. Buat project Firebase.
2. Aktifkan Authentication dengan provider Anonymous.
3. Aktifkan Cloud Firestore.
4. Salin `.env.example` menjadi `.env.local`, lalu isi semua `NEXT_PUBLIC_FIREBASE_*`.
5. Jalankan aplikasi:

```bash
npm install
npm run dev
```

## Collections

`products`

- `name`: string
- `price`: number

`daily_sales`

- `created_at`: timestamp
- `product_name`: string
- `product_id`: string
- `price`: number
- `qty`: number
- `total`: number

`expenses`

- `created_at`: timestamp
- `item`: string
- `qty`: number
- `biaya`: number
- `total`: number

`daily_reports`

- `date`: timestamp
- `modalAwal`: number
- `omzet`: number
- `pengeluaran`: number
- `labaBersih`: number
- `sisaUang`: number
- `topMenu`: string
- `totalCup`: number
- `createdAt`: timestamp

`daily_state/current`

- `modalAwal`: number
- `updatedAt`: timestamp

## Firestore Rules Awal

Rules ini cukup untuk uji coba dengan anonymous auth. Kencangkan lagi sebelum produksi.

```txt
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

## Alur

- Kasir mengubah qty menu.
- `daily_sales` diperbarui realtime di Firestore.
- Omzet, pengeluaran, laba bersih, menu terlaris, dan grafik dihitung otomatis dari listener.
- Modal awal tersimpan realtime di `daily_state/current` dengan default Rp 150.000.
- Reset harian menyimpan ringkasan ke `daily_reports`, lalu mengosongkan `daily_sales` dan `expenses`.
- Export PDF membuat laporan dari data aktif hari berjalan.
