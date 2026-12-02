-- Pencatat akun Claude Free (jalankan manual di Supabase SQL Editor)
CREATE TABLE IF NOT EXISTS public.claude_akun (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama text NOT NULL,
  last_used_at timestamptz,
  reset_jam numeric NOT NULL DEFAULT 5,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.claude_akun ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin kelola claude_akun" ON public.claude_akun;
CREATE POLICY "Admin kelola claude_akun"
ON public.claude_akun FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'))
WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Realtime (agar beranda & halaman sinkron)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.claude_akun;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
