// Data & fungsi bantu jadwal kuliah (dipakai halaman Jadwal Kuliah dan panel di beranda).
// Isi jadwal disimpan di tabel Supabase `jadwal_kuliah` (lihat supabase/jadwal-kuliah.sql).

export interface Kuliah {
  hari: number; // 0 = Minggu ... 6 = Sabtu
  jam: string;
  mk: string;
  sks: number;
  ruang: string;
  dosen: string;
}

export interface KuliahTerurai extends Kuliah {
  mulai: number; // menit sejak 00.00
  selesai: number;
}

export type StatusKelas = "berlangsung" | "berikutnya" | "selesai" | "hari-ini" | "";

export const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/* ---------- Fungsi Bantu ---------- */

export const pad = (n: number) => String(n).padStart(2, "0");

export const fmt = (m: number) => `${pad(Math.floor(m / 60))}.${pad(m % 60)}`;

export const durasi = (m: number) => {
  const h = Math.floor(m / 60);
  const mm = Math.round(m % 60);
  return ((h ? `${h} jam ` : "") + (mm ? `${mm} menit` : "")).trim() || "0 menit";
};

export const menitSekarang = (d: Date) =>
  d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;

export function statusKelas(
  d: KuliahTerurai,
  now: Date,
  daftar: KuliahTerurai[]
): StatusKelas {
  if (d.hari !== now.getDay()) return "";

  const n = menitSekarang(now);
  if (n >= d.mulai && n < d.selesai) return "berlangsung";
  if (n >= d.selesai) return "selesai";

  const berikut = daftar.filter((x) => x.hari === d.hari && x.mulai > n).sort(
    (a, b) => a.mulai - b.mulai
  )[0];

  return berikut === d ? "berikutnya" : "hari-ini";
}
