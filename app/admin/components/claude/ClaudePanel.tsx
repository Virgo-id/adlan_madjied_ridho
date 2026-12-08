"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ConfirmPakai } from "./ConfirmPakai";
import type { AkunClaude } from "./types";
import type { ClaudeApi } from "./useClaude";
import { useNow } from "./useClaude";
import { fmtSisa, fmtWaktu, hitung, urutkan } from "./utils";

export function ClaudePanel({ api, onClose }: { api: ClaudeApi; onClose: () => void }) {
  const now = useNow(1000);
  const daftar = now ? urutkan(api.akun, now) : api.akun;
  const siap = now
    ? api.akun.filter((a) => hitung(a, now).status !== "menunggu").length
    : 0;

  const [sel, setSel] = useState<string | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<AkunClaude | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  // Baris terpilih; jika belum ada / sudah dihapus, pakai baris pertama
  const aktifId = daftar.some((a) => a.id === sel) ? sel : (daftar[0]?.id ?? null);

  // Fokus ke daftar saat panel dibuka dan setelah modal ditutup, agar panah/Enter langsung bekerja
  useEffect(() => {
    if (!konfirmasi) boxRef.current?.focus();
  }, [konfirmasi]);

  useEffect(() => {
    if (!aktifId) return;
    document
      .getElementById(`claude-opt-${aktifId}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [aktifId]);

  // Tombol di dalam panel tidak boleh memicu pintasan huruf/panah milik beranda
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      onClose();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (daftar.length === 0) return;
      const i = daftar.findIndex((a) => a.id === aktifId);
      const j = e.key === "ArrowDown" ? Math.min(daftar.length - 1, i + 1) : Math.max(0, i - 1);
      setSel(daftar[j].id);
      return;
    }
    // Enter pada daftar = pakai. Enter pada tombol/tautan tetap bekerja seperti biasa.
    if (e.key === "Enter" && e.target === boxRef.current) {
      e.preventDefault();
      if (e.repeat) return;
      const a = daftar.find((x) => x.id === aktifId);
      if (a) setKonfirmasi(a);
    }
  };

  const pakai = () => {
    if (konfirmasi) void api.pakaiSekarang(konfirmasi.id);
    setKonfirmasi(null);
  };

  return (
    <aside
      aria-label="Akun Claude Free"
      onKeyDown={onKeyDown}
      className="flex h-full min-h-0 flex-col gap-3 rounded-2xl border border-white/10 bg-slate-950/75 p-4 font-sans text-white shadow-[0_8px_40px_rgba(0,0,0,0.45)]"
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Claude Free</h2>
          <p className="text-xs text-blue-100/60">
            {api.akun.length === 0
              ? "Belum ada akun"
              : `${siap} dari ${api.akun.length} akun siap dipakai`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href="/admin/claude"
            className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-blue-100/80 outline-none transition hover:bg-white/[0.08] hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Kelola
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel Claude"
            title="Tutup (Esc)"
            className="grid h-8 w-8 place-items-center rounded-lg text-blue-100/70 outline-none transition hover:bg-white/[0.1] hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-4 w-4"
            >
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </header>

      {api.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-100"
        >
          <span className="flex-1">{api.error}</span>
          <button
            type="button"
            onClick={api.dismissError}
            aria-label="Tutup pesan"
            className="rounded px-1 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-rose-200"
          >
            ×
          </button>
        </div>
      )}

      {api.status === "loading" ? (
        <p className="animate-pulse py-8 text-center text-xs font-bold uppercase tracking-widest text-blue-100/70">
          Memuat…
        </p>
      ) : api.status === "error" ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <p className="max-w-[16rem] text-sm text-blue-100/80">
            Akun belum bisa dimuat. Pastikan tabel{" "}
            <code className="text-cyan-200">claude_akun</code> sudah dibuat di Supabase.
          </p>
          <button
            type="button"
            onClick={() => void api.reload()}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-blue-100 outline-none transition hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Coba lagi
          </button>
        </div>
      ) : daftar.length === 0 ? (
        <p className="py-8 text-center text-sm text-blue-100/60">
          Belum ada akun. Tambah di halaman{" "}
          <Link href="/admin/claude" className="text-cyan-200 underline-offset-2 hover:underline">
            Claude
          </Link>
          .
        </p>
      ) : (
        <div
          ref={boxRef}
          tabIndex={0}
          role="listbox"
          aria-label="Daftar akun Claude Free"
          aria-activedescendant={aktifId ? `claude-opt-${aktifId}` : undefined}
          className="scrollbar-biru -mx-1 min-h-0 flex-1 overflow-y-auto rounded-xl px-1 outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60"
        >
          <ul className="flex flex-col gap-1.5">
            {daftar.map((a) => {
              const h = now ? hitung(a, now) : null;
              const menunggu = h?.status === "menunggu";
              const dipilih = a.id === aktifId;
              return (
                <li
                  key={a.id}
                  id={`claude-opt-${a.id}`}
                  role="option"
                  aria-selected={dipilih}
                  onClick={() => setSel(a.id)}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2 transition ${
                    dipilih
                      ? "border-cyan-300/60 bg-white/[0.1]"
                      : "border-white/10 bg-white/[0.04] hover:bg-white/[0.07]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${
                      menunggu ? "bg-amber-300" : "bg-emerald-400"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    {/* Nama/email tidak dipotong: turun ke baris berikutnya bila kepanjangan, baris ikut memanjang */}
                    <p className="text-sm font-semibold text-white [overflow-wrap:anywhere]">
                      {a.nama}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                      <p className="text-[11px] text-blue-100/60">
                        {a.lastUsedAt
                          ? `Terakhir ${fmtWaktu(a.lastUsedAt)}`
                          : "Belum pernah dicatat"}
                      </p>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            menunggu ? "text-amber-300" : "text-emerald-300"
                          }`}
                        >
                          {h ? (menunggu ? fmtSisa(h.sisaMs) : "Siap") : "--:--:--"}
                        </span>
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSel(a.id);
                            setKonfirmasi(a);
                          }}
                          title="Catat dipakai sekarang"
                          className="rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 px-2 py-1 text-[11px] font-semibold text-white outline-none transition hover:brightness-110"
                        >
                          Pakai
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="text-center text-[10px] text-blue-200/50">
        ↑↓ pilih · Enter pakai · Esc tutup
      </p>

      {konfirmasi && now && (
        <ConfirmPakai
          akun={konfirmasi}
          now={now}
          onConfirm={pakai}
          onCancel={() => setKonfirmasi(null)}
        />
      )}
    </aside>
  );
}
