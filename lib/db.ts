import { Pool, type QueryResultRow } from 'pg';
import fs from 'fs';
import path from 'path';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL não definida. Veja .env.example.');
    }
    pool = new Pool({
      connectionString,
      max: 5,
      ssl:
        connectionString.includes('sslmode=require') ||
        process.env.PGSSL === '1'
          ? { rejectUnauthorized: false }
          : undefined,
    });
  }
  return pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: any[] = [],
): Promise<{ rows: T[] }> {
  const client = getPool();
  return client.query<T>(text, params);
}

let schemaPromise: Promise<void> | null = null;

/** Cria as tabelas caso não existam (idempotente). Roda no boot em produção. */
export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const candidates = [
        path.join(process.cwd(), 'db', 'schema.sql'),
        path.join(__dirname, '..', 'db', 'schema.sql'),
      ];
      let sql: string | null = null;
      for (const p of candidates) {
        try {
          sql = fs.readFileSync(p, 'utf8');
          break;
        } catch {
          // tenta o próximo caminho
        }
      }
      if (!sql) throw new Error('db/schema.sql não encontrado');
      await query(sql);
    })();
  }
  return schemaPromise;
}
