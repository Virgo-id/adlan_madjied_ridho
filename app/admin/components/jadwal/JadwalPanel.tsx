"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { HARI, durasi, fmt, menitSekarang, statusKelas } from "./data";
import type { JadwalApi } from "./useJadwal";

// Senin sampai Minggu
const URUTAN = [1, 2, 3, 4, 5, 6, 0];
const SINGKAT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function JadwalPanel({ api, onClose }: { api: JadwalApi; onClose: () => void }) {
  const DATA = api.data;
  const [now, setNow] = useState(() => new Date());
  const [pilih, setPilih] = useState<number | null>(null); // null = ikut hari ini
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);

  // Fokus ke panel saat dibuka agar panah langsung bekerja
  useEffect(() => {
    boxRef.current?.focus();
  }, []);

  const hariIni = now.getDay();
  const hari = pilih ?? hariIni;
  const n = menitSekarang(now);

  const baris = DATA.filter((d) => d.hari === hari).sort((a, b) => a.mulai - b.mulai);
  const sksHari = baris.reduce((s, d) => s + d.sks, 0);

  const pindahHari = (arah: 1 | -1) => {
    const i = URUTAN.indexOf(hari);
    setPilih(URUTAN[(i + arah + URUTAN.length) % URUTAN.length]);
  };

  // Tombol di dalam panel tidak boleh memicu pintasan huruf/panah milik beranda
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      pindahHari(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      pindahHari(-1);
    } else if (e.key === "Home") {
      e.preventDefault();
      setPilih(null);
    }
  };

  return (
    <aside
      aria-label="Jadwal kuliah"
      onKeyDown={onKeyDown}
      className="flex h-full min-h-0 flex-col gap-3 rounded-2xl border border-white/10 bg-slate-950/75 p-4 font-sans text-white shadow-[0_8px_40px_rgba(0,0,0,0.45)]"
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Jadwal Kuliah</h2>
          <p className="text-xs text-blue-100/60">
            {HARI[hari]}
            {hari === hariIni ? " (hari ini)" : ""} ·{" "}
            {baris.length === 0 ? "tidak ada kuliah" : `${baris.length} MK · ${sksHari} SKS`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Link
            href="/admin/jadwal-kuliah"
            className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-blue-100/80 outline-none transition hover:bg-white/[0.08] hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Buka
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel jadwal"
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

      <div role="group" aria-label="Pilih hari" className="flex gap-1 rounded-xl border border-white/10 p-0.5">
        {URUTAN.map((h) => {
          const ada = DATA.some((d) => d.hari === h);
          return (
            <button
              key={h}
              type="button"
              tabIndex={-1}
              aria-pressed={h === hari}
              onClick={() => {
                setPilih(h);
                boxRef.current?.focus();
              }}
              className={`relative flex-1 rounded-lg px-1 py-1 text-[11px] font-semibold outline-none transition ${
                h === hari
                  ? "bg-white/[0.14] text-white"
                  : ada
                    ? "text-blue-100/70 hover:bg-white/[0.06] hover:text-white"
                    : "text-blue-100/30 hover:bg-white/[0.06]"
              }`}
            >
              {SINGKAT[h]}
              {h === hariIni && (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-0.5 h-1 w-1 rounded-full bg-cyan-300"
                />
              )}
            </button>
          );
        })}
      </div>

      <div
        ref={boxRef}
        tabIndex={0}
        aria-label={`Kuliah hari ${HARI[hari]}`}
        className="scrollbar-biru -mx-1 min-h-0 flex-1 overflow-y-auto rounded-xl px-1 outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60"
      >
        {api.status === "loading" ? (
          <p className="animate-pulse py-8 text-center text-xs font-bold uppercase tracking-widest text-blue-100/70">
            Memuat…
          </p>
        ) : api.status === "error" ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="max-w-[16rem] text-sm text-blue-100/80">
              Jadwal belum bisa dimuat. Pastikan tabel{" "}
              <code className="text-cyan-200">jadwal_kuliah</code> sudah dibuat di Supabase.
            </p>
            <button
              type="button"
              onClick={() => void api.reload()}
              className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-blue-100 outline-none transition hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              Coba lagi
            </button>
          </div>
        ) : baris.length === 0 ? (
          <p className="py-8 text-center text-sm text-blue-100/60">
            {hari === hariIni
              ? "Libur, tidak ada kuliah hari ini."
              : `Tidak ada kuliah hari ${HARI[hari]}.`}
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {baris.map((d) => {
              const st = statusKelas(d, now, DATA);
              const garis =
                st === "berlangsung"
                  ? "bg-emerald-400"
                  : st === "berikutnya"
                    ? "bg-amber-300"
                    : "bg-blue-400/30";
              return (
                <li
                  key={`${d.hari}-${d.jam}`}
                  className={`relative rounded-xl border py-2.5 pl-4 pr-3 ${
                    st === "berlangsung"
                      ? "border-emerald-400/50 bg-emerald-500/10"
                      : "border-white/10 bg-white/[0.04]"
                  } ${st === "selesai" ? "opacity-50" : ""}`}
                >
                  <span className={`absolute bottom-2.5 left-0 top-2.5 w-1 rounded-full ${garis}`} />
                  <p className="font-mono text-[11px] font-bold tabular-nums text-cyan-200">
                    {fmt(d.mulai)} – {fmt(d.selesai)}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold leading-snug">{d.mk}</p>
                  <p className="mt-0.5 text-[11px] text-blue-100/60">
                    {d.ruang} · {d.dosen}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-cyan-200">
                      {d.sks} SKS
                    </span>
                    {st === "berlangsung" && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-300">
                        Berlangsung · sisa {durasi(Math.ceil(d.selesai - n))}
                      </span>
                    )}
                    {st === "berikutnya" && (
                      <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
                        Berikutnya · {durasi(Math.ceil(d.mulai - n))} lagi
                      </span>
                    )}
                    {st === "selesai" && (
                      <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-blue-200">
                        Selesai
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-center text-[10px] text-blue-200/50">
        ↑↓ ganti hari · Home hari ini · Esc tutup
      </p>
    </aside>
  );
}
