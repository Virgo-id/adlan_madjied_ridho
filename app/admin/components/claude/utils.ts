import type { AkunClaude } from "./types";

export const RESET_JAM_DEFAULT = 5;

export type StatusAkun = "baru" | "siap" | "menunggu";

export function hitung(akun: AkunClaude, now: number) {
  if (!akun.lastUsedAt) {
    return { status: "baru" as StatusAkun, sisaMs: 0, resetAt: null, persen: 100 };
  }
  const mulai = new Date(akun.lastUsedAt).getTime();
  const total = akun.resetJam * 3_600_000;
  const resetAt = mulai + total;
  const sisaMs = resetAt - now;
  if (sisaMs <= 0) {
    return { status: "siap" as StatusAkun, sisaMs: 0, resetAt, persen: 100 };
  }
  const persen = Math.min(100, Math.max(0, ((now - mulai) / total) * 100));
  return { status: "menunggu" as StatusAkun, sisaMs, resetAt, persen };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function fmtSisa(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const j = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const d = s % 60;
  return `${pad(j)}:${pad(m)}:${pad(d)}`;
}

export function fmtWaktu(ms: number | string) {
  return new Date(ms).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Untuk <input type="datetime-local"> (waktu lokal, bukan UTC)
export function toLocalInput(iso: string | null) {
  const d = iso ? new Date(iso) : new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string) {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// Siap dulu (urut nama), lalu yang paling cepat reset
export function urutkan(list: AkunClaude[], now: number) {
  return [...list].sort((a, b) => {
    const ha = hitung(a, now);
    const hb = hitung(b, now);
    const ra = ha.status === "menunggu" ? ha.sisaMs : -1;
    const rb = hb.status === "menunggu" ? hb.sisaMs : -1;
    if (ra !== rb) return ra - rb;
    return a.nama.localeCompare(b.nama, "id");
  });
}
