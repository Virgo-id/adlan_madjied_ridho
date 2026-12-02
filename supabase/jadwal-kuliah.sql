-- Jadwal kuliah (jalankan manual di Supabase SQL Editor)
-- hari: 0 = Minggu, 1 = Senin, ... 6 = Sabtu
CREATE TABLE IF NOT EXISTS public.jadwal_kuliah (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hari smallint NOT NULL CHECK (hari BETWEEN 0 AND 6),
  jam_mulai time NOT NULL,
  jam_selesai time NOT NULL,
  mk text NOT NULL,
  sks smallint NOT NULL DEFAULT 0 CHECK (sks >= 0),
  ruang text NOT NULL DEFAULT '',
  dosen text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (jam_selesai > jam_mulai)
);

CREATE INDEX IF NOT EXISTS jadwal_kuliah_hari_mulai_idx
  ON public.jadwal_kuliah (hari, jam_mulai);

ALTER TABLE public.jadwal_kuliah ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin kelola jadwal_kuliah" ON public.jadwal_kuliah;
CREATE POLICY "Admin kelola jadwal_kuliah"
ON public.jadwal_kuliah FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'))
WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Realtime (agar halaman & panel beranda sinkron)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.jadwal_kuliah;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Data jadwal saat ini (Ganjil 2026/2027 · Kelas A25).
-- Hanya diisi jika tabel masih kosong, jadi aman dijalankan ulang.
INSERT INTO public.jadwal_kuliah (hari, jam_mulai, jam_selesai, mk, sks, ruang, dosen)
SELECT v.hari, v.jam_mulai::time, v.jam_selesai::time, v.mk, v.sks, v.ruang, v.dosen
FROM (VALUES
  (1, '09:15', '11:50', 'Pengantar Basis Data',              3, 'Lab. ICT 1', 'Imam Wahyudi'),
  (1, '11:50', '14:55', 'Desain dan Analisis Sistem',        3, 'RU.03',      'La Ode Abdul Wahid'),
  (2, '08:20', '11:50', 'Pemrograman Berorientasi Objek',    4, 'Lab. ICT 2', 'Imam Wahyudi'),
  (2, '11:50', '14:55', 'Pemrograman Sistem dan Jaringan',   3, 'Lab. ICT 1', 'Nur Prayogo Fajry'),
  (3, '11:00', '14:05', 'Komunikasi Data',                   3, 'RU.01',      'La Ode Abdul Wahid'),
  (0, '11:00', '14:05', 'Rekayasa Perangkat Lunak',          3, 'Lab. ICT 2', 'Mohammad Waail Al Wajieh'),
  (0, '14:05', '15:45', 'Manajemen Sistem Informasi',        2, 'RU.03',      'Fanani Rahman Arif, S.T.')
) AS v(hari, jam_mulai, jam_selesai, mk, sks, ruang, dosen)
WHERE NOT EXISTS (SELECT 1 FROM public.jadwal_kuliah);
