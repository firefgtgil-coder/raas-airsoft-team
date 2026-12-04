#!/usr/bin/env node
/* Aplica db/schema.sql e o seed inicial (7 ADMs + configurações).
   Uso: DATABASE_URL=postgres://... node scripts/setup-db.mjs
   Idempotente — pode rodar mais de uma vez. */
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL não definida. Veja .env.example.');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString, ssl: connectionString.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined });

const schema = readFileSync(path.join(root, 'db', 'schema.sql'), 'utf8');
await pool.query(schema);

await pool.query(
  `INSERT INTO settings (key, value) VALUES
     ('monthly_fee', 'R$ 20,00'),
     ('fee_due', 'até o último dia do mês'),
     ('finance_admin_name', 'Aleixo')
   ON CONFLICT (key) DO NOTHING`,
);

const admins = [
  ['Gilberto', '12981026269', 'ADM', false],
  ['Helmer', '12997261154', 'ADM', false],
  ['Ewerton', '12991921420', 'ADM', false],
  ['Rodrigo', '12996751033', 'ADM', false],
  ['Aleixo', '12988444078', 'ADM · Financeiro', true],
  ['Matheus', '12991227203', 'ADM', false],
  ['João', '12981170069', 'ADM', false],
];
for (const [name, phone, role, isFinance] of admins) {
  await pool.query(
    'INSERT INTO admins (name, phone, role, is_finance) VALUES ($1, $2, $3, $4) ON CONFLICT (name) DO NOTHING',
    [name, phone, role, isFinance],
  );
}

console.log('Banco pronto: tabelas criadas e 7 ADMs pré-cadastrados.');
await pool.end();
