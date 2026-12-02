"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Clock,
  MapPin,
  GraduationCap,
  PartyPopper,
} from "lucide-react";
import {
  HARI,
  durasi,
  fmt,
  pad,
  statusKelas,
} from "../components/jadwal/data";
import { useJadwal } from "../components/jadwal/useJadwal";
import { supabase } from "@/lib/supabase";

/* ---------- Tipe & Data ---------- */

const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

// Urutan tampilan: Senin sampai Minggu
const URUTAN = [1, 2, 3, 4, 5, 6, 0];

// Warna bingkai kartu, sama seperti halaman admin lainnya
const WARNA_KARTU = [
  "from-blue-600 to-cyan-400",
  "from-sky-500 to-blue-700",
  "from-cyan-500 to-blue-600",
  "from-blue-800 to-sky-500",
];

/* ---------- Halaman ---------- */

export default function JadwalKuliahPage() {
  // null saat server render agar tidak terjadi hydration mismatch
  const [now, setNow] = useState<Date | null>(null);

  // Jadwal ada di database (hanya admin): periksa login dulu, baru muat
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const jadwal = useJadwal(!loading);
  const DATA = jadwal.data;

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

  useEffect(() => {
    const tick = () => setNow(new Date());
    const awal = setTimeout(tick, 0);
    const interval = setInterval(tick, 1000);

    return () => {
      clearTimeout(awal);
      clearInterval(interval);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sans">
        <p className="animate-pulse text-xs font-bold uppercase tracking-[0.3em] text-blue-100">
          Memeriksa autentikasi...
        </p>
      </div>
    );
  }

  const hariIni = now ? now.getDay() : -1;

  const agendaHariIni = DATA.filter((d) => d.hari === hariIni).sort(
    (a, b) => a.mulai - b.mulai
  );

  const hariAktif = URUTAN.filter((h) => DATA.some((d) => d.hari === h));

  return (
    // Tanpa background & tanpa offset sidebar: keduanya sudah ditangani layout admin
    <main className="min-h-screen px-5 pb-28 pt-12 font-sans text-zinc-50 antialiased md:pb-24">
      {/* ---------- Header ---------- */}
      <div className="mx-auto mb-8 flex w-full max-w-6xl flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-blue-500 to-cyan-400 text-white">
            <CalendarDays className="h-5 w-5" strokeWidth={2.25} />
          </span>
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
              Jadwal Kuliah
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-blue-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
              Ganjil 2026/2027 · Kelas A25
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-3xl font-black tabular-nums leading-none tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)]">
            {now
              ? `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
              : "--:--:--"}
          </p>
          <p className="mt-1 text-xs font-semibold text-blue-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
            {now
              ? `${HARI[now.getDay()]}, ${now.getDate()} ${BULAN[now.getMonth()]} ${now.getFullYear()}`
              : "Memuat tanggal…"}
          </p>
        </div>
      </div>

      {/* ---------- Status data ---------- */}
      {jadwal.status === "error" && (
        <div
          role="alert"
          className="mx-auto mb-6 flex w-full max-w-6xl flex-wrap items-center gap-3 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-100"
        >
          <span className="flex-1">
            {jadwal.error ?? "Jadwal belum bisa dimuat."} Pastikan{" "}
            <code className="text-cyan-200">supabase/jadwal-kuliah.sql</code> sudah dijalankan.
          </span>
          <button
            type="button"
            onClick={() => void jadwal.reload()}
            className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold outline-none transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Coba lagi
          </button>
        </div>
      )}
      {jadwal.status === "ready" && DATA.length === 0 && (
        <p className="mx-auto mb-6 w-full max-w-6xl rounded-2xl border border-white/10 bg-blue-950/60 px-4 py-3 text-sm text-blue-100/80">
          Belum ada jadwal. Tambahkan baris di tabel{" "}
          <code className="text-cyan-200">jadwal_kuliah</code> pada Supabase.
        </p>
      )}

      {/* ---------- Kotak Hari Ini ---------- */}
      <section className="mx-auto mb-6 w-full max-w-6xl rounded-[1.75rem] bg-linear-to-br from-blue-800 to-sky-500 p-1.5">
        <div className="rounded-[1.4rem] bg-blue-950/90 px-5 py-4">
          <h3 className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-blue-200/70">
            <CalendarDays className="h-3.5 w-3.5" />
            Hari Ini
          </h3>

          {!now || jadwal.status === "loading" ? (
            <p className="text-xs text-blue-200/70">Memuat…</p>
          ) : jadwal.status === "error" ? (
            <p className="text-xs text-rose-200">Jadwal belum bisa dimuat.</p>
          ) : agendaHariIni.length === 0 ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <PartyPopper className="h-4 w-4 shrink-0" />
              Libur, tidak ada kuliah hari ini. Selamat istirahat!
            </p>
          ) : (
            <ul className="divide-y divide-blue-400/15">
              {agendaHariIni.map((d) => {
                const st = statusKelas(d, now, DATA);
                return (
                  <li
                    key={`${d.hari}-${d.jam}`}
                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-xs ${
                      st === "selesai" ? "opacity-45" : ""
                    }`}
                  >
                    <span
                      className={`flex min-w-[7rem] items-center gap-1.5 font-bold tabular-nums ${
                        st === "berlangsung" ? "text-emerald-300" : "text-cyan-200"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      {fmt(d.mulai)}–{fmt(d.selesai)}
                    </span>
                    <span className="flex-1 text-sm font-semibold text-white">
                      {d.mk}
                    </span>
                    <span className="flex items-center gap-1 text-blue-200/80">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {d.ruang}
                    </span>
                    {st === "berlangsung" && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-300">
                        Berlangsung
                      </span>
                    )}
                    {st === "berikutnya" && (
                      <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
                        Berikutnya
                      </span>
                    )}
                    {st === "selesai" && (
                      <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-blue-200">
                        Selesai
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* ---------- Papan Mingguan ---------- */}
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] items-start gap-5">
        {hariAktif.map((h, i) => {
          const baris = DATA.filter((d) => d.hari === h).sort(
            (a, b) => a.mulai - b.mulai
          );
          const sksHari = baris.reduce((s, d) => s + d.sks, 0);
          const adalahHariIni = h === hariIni;

          return (
            <section
              key={h}
              className={`rounded-[1.75rem] bg-linear-to-br ${WARNA_KARTU[i % WARNA_KARTU.length]} p-1.5 transition duration-300 hover:-translate-y-1 ${
                adalahHariIni ? "ring-2 ring-cyan-200/80" : ""
              }`}
            >
              <div className="rounded-[1.4rem] bg-blue-950/90 p-3">
                {/* Header hari */}
                <div className="mb-3 flex items-center justify-between gap-2 px-1.5 pt-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-white">{HARI[h]}</h3>
                    {adalahHariIni && (
                      <span className="rounded-full bg-linear-to-r from-blue-500 to-cyan-400 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-white">
                        Hari ini
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200/70">
                    {baris.length} MK · {sksHari} SKS
                  </span>
                </div>

                {/* Daftar kelas */}
                <div className="flex flex-col gap-2">
                  {baris.map((d) => {
                    const st = now ? statusKelas(d, now, DATA) : "";

                    const garis =
                      st === "berlangsung"
                        ? "bg-emerald-400"
                        : st === "berikutnya"
                          ? "bg-amber-300"
                          : st === "hari-ini"
                            ? "bg-cyan-300"
                            : "bg-blue-400/30";

                    return (
                      <article
                        key={`${d.hari}-${d.jam}`}
                        className={`relative rounded-2xl border py-3 pl-4 pr-3 transition duration-200 ${
                          st === "berlangsung"
                            ? "border-emerald-400/50 bg-emerald-500/10"
                            : "border-blue-400/20 bg-blue-900/30 hover:bg-blue-800/40"
                        } ${st === "selesai" ? "opacity-50" : ""}`}
                      >
                        <span
                          className={`absolute bottom-3 left-0 top-3 w-1 rounded-full ${garis}`}
                        />

                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums text-cyan-200">
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-3 w-3 shrink-0" />
                            {fmt(d.mulai)} – {fmt(d.selesai)}
                          </span>
                          <span className="text-blue-200/60">
                            {durasi(d.selesai - d.mulai)}
                          </span>
                        </div>

                        <h4 className="mb-1.5 mt-1 text-sm font-extrabold leading-snug text-white">
                          {d.mk}
                        </h4>

                        <div className="flex flex-col gap-1 text-[11px] leading-relaxed text-blue-200/80">
                          <span className="flex items-center gap-1.5">
                            <MapPin className="h-3 w-3 shrink-0" />
                            {d.ruang}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <GraduationCap className="h-3 w-3 shrink-0" />
                            {d.dosen}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {st === "berlangsung" && (
                            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-300">
                              Berlangsung
                            </span>
                          )}
                          {st === "berikutnya" && (
                            <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
                              Berikutnya
                            </span>
                          )}
                          {st === "selesai" && (
                            <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-blue-200">
                              Selesai
                            </span>
                          )}
                          <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-cyan-200">
                            {d.sks} SKS
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}