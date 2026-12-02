export type AkunClaude = {
  id: string;
  nama: string;
  lastUsedAt: string | null; // ISO timestamp
  resetJam: number; // lama jam sampai limit reset
  createdAt: string;
};
