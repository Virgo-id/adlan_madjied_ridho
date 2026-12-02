"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fmt, type KuliahTerurai } from "./data";

const COLS = "id,hari,jam_mulai,jam_selesai,mk,sks,ruang,dosen";

type Row = {
  id: string;
  hari: number;
  jam_mulai: string; // "HH:MM:SS"
  jam_selesai: string;
  mk: string;
  sks: number;
  ruang: string;
  dosen: string;
};

// "09:15:00" -> menit sejak 00.00
const menit = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const toKuliah = (r: Row): KuliahTerurai => {
  const mulai = menit(r.jam_mulai);
  const selesai = menit(r.jam_selesai);
  return {
    hari: r.hari,
    jam: `${fmt(mulai)}-${fmt(selesai)}`,
    mk: r.mk,
    sks: r.sks,
    ruang: r.ruang,
    dosen: r.dosen,
    mulai,
    selesai,
  };
};

export type JadwalApi = ReturnType<typeof useJadwal>;

export function useJadwal(enabled: boolean) {
  const [data, setData] = useState<KuliahTerurai[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("jadwal_kuliah")
      .select(COLS)
      .order("hari", { ascending: true })
      .order("jam_mulai", { ascending: true })
      .limit(500);
    if (!alive.current) return;
    if (error) {
      setError(`Gagal memuat jadwal: ${error.message}`);
      setStatus((p) => (p === "ready" ? p : "error"));
      return;
    }
    setData(((data ?? []) as unknown as Row[]).map(toKuliah));
    setStatus("ready");
    setError(null);
  }, []);

  // Muat + sinkron antar tab/perangkat lewat realtime
  useEffect(() => {
    if (!enabled) return;
    alive.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    void load();

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void load(), 300);
    };

    const channel = supabase
      .channel("jadwal-kuliah")
      .on("postgres_changes", { event: "*", schema: "public", table: "jadwal_kuliah" }, schedule)
      .subscribe();

    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      alive.current = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [enabled, load]);

  return { data, status, error, reload: load };
}
