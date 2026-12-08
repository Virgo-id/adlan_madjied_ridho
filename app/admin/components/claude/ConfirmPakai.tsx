"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import type { AkunClaude } from "./types";
import { fmtSisa, hitung } from "./utils";

// Modal konfirmasi: Enter = Pakai, Esc = Batal. Event tidak diteruskan ke pintasan beranda.
export function ConfirmPakai({
  akun,
  now,
  onConfirm,
  onCancel,
}: {
  akun: AkunClaude;
  now: number;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const okRef = useRef<HTMLButtonElement | null>(null);
  const batalRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    okRef.current?.focus();
  }, []);

  const h = hitung(akun, now);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) onConfirm();
    } else if (e.key === "Tab") {
      e.preventDefault();
      const next =
        document.activeElement === okRef.current ? batalRef.current : okRef.current;
      next?.focus();
    }
  };

  return createPortal(
    <div
      onKeyDown={onKeyDown}
      onClick={onCancel}
      className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4 font-sans"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-pakai-judul"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-950 p-5 text-white shadow-[0_8px_40px_rgba(0,0,0,0.6)]"
      >
        <h2 id="confirm-pakai-judul" className="text-base font-bold">
          Pakai akun ini?
        </h2>
        <p className="mt-2 text-sm text-blue-100/80">
          Catat <span className="font-semibold text-white [overflow-wrap:anywhere]">{akun.nama}</span> dipakai sekarang.
          Limit reset dihitung {akun.resetJam} jam dari sekarang.
        </p>
        {h.status === "menunggu" && (
          <p className="mt-2 rounded-lg border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
            Akun ini masih menunggu reset (sisa {fmtSisa(h.sisaMs)}). Waktu terakhir pakai akan
            ditimpa.
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={batalRef}
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-blue-100/80 outline-none transition hover:bg-white/[0.08] hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Batal <span className="ml-1 text-[10px] text-blue-300/60">Esc</span>
          </button>
          <button
            ref={okRef}
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Pakai <span className="ml-1 text-[10px] text-white/70">Enter</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
