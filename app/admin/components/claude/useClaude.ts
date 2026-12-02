"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { AkunClaude } from "./types";
import { RESET_JAM_DEFAULT } from "./utils";

const COLS = "id,nama,last_used_at,reset_jam,created_at";

type Row = {
  id: string;
  nama: string;
  last_used_at: string | null;
  reset_jam: number | string;
  created_at: string;
};

const toAkun = (r: Row): AkunClaude => ({
  id: r.id,
  nama: r.nama,
  lastUsedAt: r.last_used_at,
  resetJam: Number(r.reset_jam),
  createdAt: r.created_at,
});

export type ClaudeApi = ReturnType<typeof useClaude>;

// Detik berjalan untuk hitung mundur. null di render pertama agar tidak beda dengan server.
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function useClaude(enabled: boolean) {
  const [akun, setAkun] = useState<AkunClaude[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  const alive = useRef(true);
  const ref = useRef<AkunClaude[]>([]);
  useEffect(() => {
    ref.current = akun;
  }, [akun]);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("claude_akun")
      .select(COLS)
      .order("created_at", { ascending: true })
      .limit(200);
    if (!alive.current) return;
    if (error) {
      setError(`Gagal memuat akun Claude: ${error.message}`);
      setStatus((p) => (p === "ready" ? p : "error"));
      return;
    }
    setAkun(((data ?? []) as unknown as Row[]).map(toAkun));
    setStatus("ready");
    setError(null);
  }, []);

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
      .channel("claude-akun")
      .on("postgres_changes", { event: "*", schema: "public", table: "claude_akun" }, schedule)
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

  const add = useCallback(async (namaRaw: string, resetJam: number) => {
    const nama = namaRaw.replace(/\s+/g, " ").trim().slice(0, 60);
    if (!nama) return false;
    const jam = resetJam > 0 ? resetJam : RESET_JAM_DEFAULT;
    const { data, error } = await supabase
      .from("claude_akun")
      .insert({ nama, reset_jam: jam })
      .select(COLS)
      .single();
    if (error) {
      setError(`Gagal menambah akun: ${error.message}`);
      return false;
    }
    setAkun((p) => [...p, toAkun(data as unknown as Row)]);
    setError(null);
    return true;
  }, []);

  // Ubah di layar dulu, batalkan jika server menolak
  const patch = useCallback(
    async (id: string, change: Partial<Pick<AkunClaude, "nama" | "lastUsedAt" | "resetJam">>) => {
      const cur = ref.current.find((a) => a.id === id);
      if (!cur) return;
      setAkun((p) => p.map((a) => (a.id === id ? { ...a, ...change } : a)));

      const body: Record<string, unknown> = {};
      if (change.nama !== undefined) body.nama = change.nama;
      if (change.lastUsedAt !== undefined) body.last_used_at = change.lastUsedAt;
      if (change.resetJam !== undefined) body.reset_jam = change.resetJam;

      const { error } = await supabase.from("claude_akun").update(body).eq("id", id);
      if (error) {
        setAkun((p) => p.map((a) => (a.id === id ? cur : a)));
        setError(`Gagal menyimpan: ${error.message}`);
      }
    },
    []
  );

  const pakaiSekarang = useCallback(
    (id: string) => patch(id, { lastUsedAt: new Date().toISOString() }),
    [patch]
  );

  const setWaktu = useCallback(
    (id: string, iso: string | null) => patch(id, { lastUsedAt: iso }),
    [patch]
  );

  const ubah = useCallback(
    (id: string, namaRaw: string, resetJam: number) => {
      const nama = namaRaw.replace(/\s+/g, " ").trim().slice(0, 60);
      if (!nama || !(resetJam > 0)) return Promise.resolve();
      return patch(id, { nama, resetJam });
    },
    [patch]
  );

  const remove = useCallback(async (id: string) => {
    const cur = ref.current.find((a) => a.id === id);
    if (!cur) return;
    setAkun((p) => p.filter((a) => a.id !== id));
    const { error } = await supabase.from("claude_akun").delete().eq("id", id);
    if (error) {
      setAkun((p) => [...p, cur]);
      setError(`Gagal menghapus: ${error.message}`);
    }
  }, []);

  return {
    akun,
    status,
    error,
    add,
    pakaiSekarang,
    setWaktu,
    ubah,
    remove,
    reload: load,
    dismissError: () => setError(null),
  };
}
