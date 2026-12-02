"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, RotateCcw, Sparkles, Timer, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { AkunClaude } from "../components/claude/types";
import { ConfirmPakai } from "../components/claude/ConfirmPakai";
import { useClaude, useNow, type ClaudeApi } from "../components/claude/useClaude";
import {
  RESET_JAM_DEFAULT,
  fmtSisa,
  fmtWaktu,
  fromLocalInput,
  hitung,
  toLocalInput,
  urutkan,
} from "../components/claude/utils";

const INPUT =
  "rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-sm text-white outline-none placeholder:text-blue-200/40 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-300/50";
const TOMBOL_KECIL =
  "inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-blue-100/80 outline-none transition hover:bg-white/[0.08] hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300";

/* ---------- Form tambah akun ---------- */

function FormTambah({ onAdd }: { onAdd: ClaudeApi["add"] }) {
  const [nama, setNama] = useState("");
  const [jam, setJam] = useState(String(RESET_JAM_DEFAULT));
  const [pending, setPending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending || !nama.trim()) return;
    setPending(true);
    const ok = await onAdd(nama, Number(jam));
    setPending(false);
    if (ok) setNama("");
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-slate-950/60 p-4 sm:flex-row sm:items-end"
    >
      <label className="flex min-w-0 flex-1 flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-blue-200/70">
        Nama akun
        <input
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          maxLength={60}
          placeholder="Contoh: Akun 1"
          className={`${INPUT} normal-case tracking-normal`}
        />
      </label>
      <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-blue-200/70 sm:w-36">
        Reset (jam)
        <input
          type="number"
          min={0.5}
          step={0.5}
          value={jam}
          onChange={(e) => setJam(e.target.value)}
          className={`${INPUT} normal-case tracking-normal`}
        />
      </label>
      <button
        type="submit"
        disabled={pending || !nama.trim() || !(Number(jam) > 0)}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 text-sm font-semibold text-white outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:opacity-40"
      >
        <Plus className="h-4 w-4" />
        Tambah
      </button>
    </form>
  );
}

/* ---------- Kartu akun ---------- */

function KartuAkun({
  akun,
  now,
  api,
  onPakai,
}: {
  akun: AkunClaude;
  now: number;
  api: ClaudeApi;
  onPakai: (a: AkunClaude) => void;
}) {
  const h = hitung(akun, now);
  const menunggu = h.status === "menunggu";

  const [mode, setMode] = useState<"lihat" | "waktu" | "ubah">("lihat");
  const [waktu, setWaktu] = useState("");
  const [nama, setNama] = useState(akun.nama);
  const [jam, setJam] = useState(String(akun.resetJam));

  const bukaWaktu = () => {
    setWaktu(toLocalInput(akun.lastUsedAt));
    setMode("waktu");
  };
  const bukaUbah = () => {
    setNama(akun.nama);
    setJam(String(akun.resetJam));
    setMode("ubah");
  };

  const simpanWaktu = () => {
    const iso = fromLocalInput(waktu);
    if (!iso) return;
    void api.setWaktu(akun.id, iso);
    setMode("lihat");
  };
  const simpanUbah = () => {
    void api.ubah(akun.id, nama, Number(jam));
    setMode("lihat");
  };

  const hapus = () => {
    if (window.confirm(`Hapus akun "${akun.nama}"?`)) void api.remove(akun.id);
  };

  return (
    <article
      className={`rounded-2xl border p-4 ${
        menunggu
          ? "border-amber-300/25 bg-slate-950/70"
          : "border-emerald-400/30 bg-slate-950/70"
      }`}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-white">{akun.nama}</h3>
          <p className="text-[11px] text-blue-100/60">Reset {akun.resetJam} jam setelah dipakai</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
            menunggu
              ? "bg-amber-400/20 text-amber-300"
              : "bg-emerald-500/20 text-emerald-300"
          }`}
        >
          {menunggu ? "Menunggu" : "Siap"}
        </span>
      </header>

      <div className="mt-4 text-center">
        <p
          className={`font-mono text-4xl font-light tabular-nums tracking-tight ${
            menunggu ? "text-amber-200" : "text-emerald-300"
          }`}
        >
          {menunggu ? fmtSisa(h.sisaMs) : "Siap"}
        </p>
        <p className="mt-1 text-[11px] text-blue-100/60">
          {menunggu && h.resetAt
            ? `Reset ${fmtWaktu(h.resetAt)}`
            : h.status === "siap" && h.resetAt
              ? `Sudah reset sejak ${fmtWaktu(h.resetAt)}`
              : "Belum pernah dicatat"}
        </p>
      </div>

      <div
        role="progressbar"
        aria-label="Menuju reset"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(h.persen)}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ${
            menunggu ? "bg-gradient-to-r from-amber-400 to-amber-200" : "bg-emerald-400"
          }`}
          style={{ width: `${h.persen}%` }}
        />
      </div>

      <p className="mt-3 text-xs text-blue-100/70">
        Terakhir dipakai:{" "}
        <span className="font-semibold text-white">
          {akun.lastUsedAt ? fmtWaktu(akun.lastUsedAt) : "-"}
        </span>
      </p>

      {mode === "lihat" && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onPakai(akun)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 px-3 py-1.5 text-xs font-semibold text-white outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <Timer className="h-3.5 w-3.5" />
            Pakai sekarang
          </button>
          <button type="button" onClick={bukaWaktu} className={TOMBOL_KECIL} title="Atur waktu manual">
            <Pencil className="h-3.5 w-3.5" />
            Waktu
          </button>
          <button type="button" onClick={bukaUbah} className={TOMBOL_KECIL} title="Ubah nama / lama reset">
            Ubah
          </button>
          {akun.lastUsedAt && (
            <button
              type="button"
              onClick={() => void api.setWaktu(akun.id, null)}
              className={TOMBOL_KECIL}
              title="Hapus catatan waktu"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={hapus}
            aria-label={`Hapus ${akun.nama}`}
            className={`${TOMBOL_KECIL} ml-auto hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-100`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {mode === "waktu" && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <input
            type="datetime-local"
            value={waktu}
            onChange={(e) => setWaktu(e.target.value)}
            aria-label="Waktu terakhir dipakai"
            className={`${INPUT} py-1.5 text-xs [color-scheme:dark]`}
          />
          <button type="button" onClick={simpanWaktu} aria-label="Simpan" className={TOMBOL_KECIL}>
            <Check className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setMode("lihat")} aria-label="Batal" className={TOMBOL_KECIL}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {mode === "ubah" && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <input
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            maxLength={60}
            aria-label="Nama akun"
            className={`${INPUT} min-w-0 flex-1 py-1.5 text-xs`}
          />
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={jam}
            onChange={(e) => setJam(e.target.value)}
            aria-label="Lama reset (jam)"
            className={`${INPUT} w-20 py-1.5 text-xs`}
          />
          <button type="button" onClick={simpanUbah} aria-label="Simpan" className={TOMBOL_KECIL}>
            <Check className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setMode("lihat")} aria-label="Batal" className={TOMBOL_KECIL}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </article>
  );
}

/* ---------- Halaman ---------- */

export default function ClaudePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const api = useClaude(!loading);
  const now = useNow(1000);
  const [konfirmasi, setKonfirmasi] = useState<AkunClaude | null>(null);

  useEffect(() => {
    let aktif = true;
    const cekUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!aktif) return;
      if (!user) router.replace("/loginadmin");
      else setLoading(false);
    };
    void cekUser();
    return () => {
      aktif = false;
    };
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans">
        <p className="animate-pulse text-xs font-bold uppercase tracking-[0.3em] text-blue-100">
          Memeriksa autentikasi...
        </p>
      </div>
    );
  }

  const daftar = now ? urutkan(api.akun, now) : api.akun;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 font-sans text-white antialiased sm:px-6">
      <header className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-400">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-black">Claude Free</h1>
          <p className="text-sm text-blue-100/70">
            Catat kapan tiap akun terakhir dipakai dan hitung mundur sampai limit reset.
          </p>
        </div>
      </header>

      <FormTambah onAdd={api.add} />

      {api.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-100"
        >
          <span className="flex-1">{api.error}</span>
          <button
            type="button"
            onClick={api.dismissError}
            aria-label="Tutup pesan"
            className="rounded p-0.5 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-rose-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {api.status === "loading" ? (
        <p className="animate-pulse py-10 text-center text-xs font-bold uppercase tracking-widest text-blue-100/70">
          Memuat…
        </p>
      ) : api.status === "error" ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="max-w-sm text-sm text-blue-100/80">
            Akun belum bisa dimuat. Jalankan <code className="text-cyan-200">supabase/claude-akun.sql</code>{" "}
            di Supabase untuk membuat tabel <code className="text-cyan-200">claude_akun</code>.
          </p>
          <button type="button" onClick={() => void api.reload()} className={TOMBOL_KECIL}>
            Coba lagi
          </button>
        </div>
      ) : daftar.length === 0 ? (
        <p className="py-10 text-center text-sm text-blue-100/60">
          Belum ada akun. Tambahkan satu di atas.
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-4">
          {now &&
            daftar.map((a) => <KartuAkun key={a.id} akun={a} now={now} api={api} onPakai={setKonfirmasi} />)}
        </div>
      )}

      {konfirmasi && now && (
        <ConfirmPakai
          akun={konfirmasi}
          now={now}
          onConfirm={() => {
            void api.pakaiSekarang(konfirmasi.id);
            setKonfirmasi(null);
          }}
          onCancel={() => setKonfirmasi(null)}
        />
      )}
    </main>
  );
}
