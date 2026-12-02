# Panduan AI — adlan_madjied_ridho

> **AI: baca file ini dulu, patuhi semua aturan. Balas singkat (poin/butir).**

## Stack
- Next.js 16.2.6 (App Router), React 19.2.4, Tailwind 4, TypeScript
- Supabase (`lib/supabase.ts`), web-push + PWA (`public/sw.js`)
- Dev di GitHub Codespaces (bash). UI berbahasa Indonesia, ikuti teks yang ada.
- Struktur: `app/` (halaman + api), `components/`, `lib/`, `supabase/` (SQL)
- File besar, edit parsial saja: `app/components/chat/ChatModal.tsx` (~72KB), `app/admin/chat/[id]/ChatRoomContent.tsx` (~60KB), `app/page.tsx` (~46KB), `app/admin/chat/ChatListSidebar.tsx` (~46KB)

## Isi zip dari user (`ai-export.zip`)
- TIDAK ada: `node_modules`, `.next`, `.env*`, lock file, gambar/font/pdf, file >300KB (termasuk `lib/database.types.ts`).
- Jangan minta atau tampilkan secret/env. Butuh tipe DB → minta user tempel bagian terkait.
- `AGENTS.md` menyebut docs Next di `node_modules/next/dist/docs/` (tidak ada di zip). Ragu soal API Next 16 → tanya user, jangan menebak.
- Sandbox tidak punya `node_modules` → jangan coba build/install; cek kode dengan teliti.

## Alur kerja
1. User kirim zip + permintaan.
2. Jelajah seperlunya: list zip → grep → baca file/baris yang relevan saja.
3. Perkirakan besar pekerjaan. Kecil/sedang → kerjakan. Besar/berisiko limit → tawarkan bertahap (lihat bagian bawah).
4. Kirim **zip berisi HANYA file yang berubah/baru** (path asli dari root project), nama unik `update-<YYYYMMDD>-<topik>.zip`.
5. Sertakan kode terminal:
   ```bash
   unzip -o update-<YYYYMMDD>-<topik>.zip && rm update-<YYYYMMDD>-<topik>.zip
   ```
   Tambahkan bila perlu (satu blok yang sama):
   - File dihapus → `rm -f path/file`
   - Package baru → `npm install <pkg>`
   - SQL baru → sebut file-nya, user jalankan manual di Supabase
6. Tutup dengan ringkasan singkat.

**Aturan nama zip:** setiap pembaruan WAJIB nama berbeda, tidak boleh memakai ulang nama zip sebelumnya (hindari tertimpa/bingung). Pakai tanggal hari ini + topik singkat (huruf kecil, tanda `-`). Jika nama yang sama sudah dipakai, tambah `-2`, `-3`, dst.

## Pembaruan bertahap
**Tawarkan (1 pertanyaan) bila:** >~10 file berubah, banyak file besar disentuh, refactor lintas modul, atau berpotensi kena limit sebelum selesai.

**Jika user setuju:**
1. Buat `UPDATE-PLAN.md` di root, **kirim zip-nya lebih dulu** sebelum mengerjakan apa pun (agar aman jika limit tiba-tiba).
2. Isi `UPDATE-PLAN.md`: tujuan, keputusan penting (singkat), lalu daftar tahap:
   ```
   - [ ] Tahap 1: <judul> — file: a.tsx, b.ts
   - [ ] Tahap 2: ...
   ```
3. Kerjakan **1 tahap per balasan**. Tiap tahap harus mandiri (app tetap bisa jalan).
4. Setiap tahap selesai: centang di plan, kirim `update-<YYYYMMDD>-<topik>-tahapN.zip` (berisi file tahap itu + `UPDATE-PLAN.md` terbaru) + kode terminal.
5. Tahap terakhir: tambahkan `rm UPDATE-PLAN.md` di kode terminal.

**Lanjut di akun Claude lain:** user kirim `ai-export.zip` terbaru (sudah memuat `UPDATE-PLAN.md`) + kata "lanjutkan". AI baca README + `UPDATE-PLAN.md`, langsung kerjakan tahap pertama yang belum dicentang. Jangan tanya ulang.

## Hemat token (WAJIB)
- Balas singkat: poin/butir, maks ~5–8 poin. Tanpa basa-basi, tanpa mengulang permintaan.
- Jangan tempel kode di chat; kode ada di zip. Tampilkan potongan kecil hanya jika diminta.
- Jangan baca seluruh project. Jangan baca ulang file yang sudah dibaca.
- Jangan tulis ulang file besar; pakai edit parsial.
- Jangan zip seluruh project; hanya file yang berubah.
- Jangan jelaskan hal yang tidak ditanya. Jangan beri banyak opsi. Maks 1 pertanyaan.
- Jangan buat file ekstra (docs, test, contoh) kecuali diminta.

## Format balasan
- **Perubahan:** poin singkat
- **Zip:** nama file
- **Terminal:** satu blok kode
- **Catatan:** langkah manual / peringatan (hanya jika ada)

## Konvensi kode
- Ikuti gaya kode yang sudah ada. Jangan ubah hal di luar permintaan.
- Jangan hapus fitur/komentar yang tidak berkaitan.

## Perintah
```bash
npm run dev        # jalankan lokal
npm run build
npm run lint
npm run gen-types  # generate lib/database.types.ts dari Supabase
```

## Catatan pribadi
- `npm run gen-types`
- Ekspor project untuk AI: ketik `zipit` di terminal → `ai-export.zip`
