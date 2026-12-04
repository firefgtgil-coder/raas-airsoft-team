import { ensureSchema, query } from './db';

export type AdminRow = {
  id: number;
  name: string;
  phone: string;
  role: string;
  is_finance: boolean;
  claimed_at: string | null;
  user_id: number | null;
};

/** 7 ADMs pré-cadastrados. As contas começam NÃO reivindicadas (primeiro acesso). */
export const SEED_ADMINS: Array<{
  name: string;
  phone: string;
  role: string;
  is_finance: boolean;
}> = [
  { name: 'Gilberto', phone: '12981026269', role: 'ADM', is_finance: false },
  { name: 'Helmer', phone: '12997261154', role: 'ADM', is_finance: false },
  { name: 'Ewerton', phone: '12991921420', role: 'ADM', is_finance: false },
  { name: 'Rodrigo', phone: '12996751033', role: 'ADM', is_finance: false },
  { name: 'Aleixo', phone: '12988444078', role: 'ADM · Financeiro', is_finance: true },
  { name: 'Matheus', phone: '12991227203', role: 'ADM', is_finance: false },
  { name: 'João', phone: '12981170069', role: 'ADM', is_finance: false },
];

let seedPromise: Promise<void> | null = null;

/** Cria configurações e os 7 ADMs caso ainda não existam. Idempotente. */
export function ensureSeed(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      await ensureSchema();
      await query(
        `INSERT INTO settings (key, value) VALUES
          ('monthly_fee', 'R$ 20,00'),
          ('fee_due', 'até o último dia do mês'),
          ('finance_admin_name', 'Aleixo')
         ON CONFLICT (key) DO NOTHING`,
      );
      for (const a of SEED_ADMINS) {
        await query(
          `INSERT INTO admins (name, phone, role, is_finance)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (name) DO NOTHING`,
          [a.name, a.phone, a.role, a.is_finance],
        );
      }
    })();
  }
  return seedPromise;
}

export async function getSetting(key: string, fallback = ''): Promise<string> {
  const { rows } = await query<{ value: string }>(
    'SELECT value FROM settings WHERE key = $1',
    [key],
  );
  return rows[0]?.value ?? fallback;
}

export async function listAdmins(): Promise<AdminRow[]> {
  const { rows } = await query<AdminRow>(
    'SELECT * FROM admins ORDER BY name ASC',
  );
  return rows;
}

export async function listUnclaimedAdmins(): Promise<AdminRow[]> {
  const { rows } = await query<AdminRow>(
    'SELECT * FROM admins WHERE claimed_at IS NULL ORDER BY name ASC',
  );
  return rows;
}
