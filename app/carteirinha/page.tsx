import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import CardGenerator from '@/components/CardGenerator';
import { getSessionUser, levelFor } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureSeed } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export default async function CarteirinhaPage() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) redirect('/');
  if (user.must_change_password) redirect('/trocar-senha');
  if (user.status === 'pending') redirect('/painel');

  const xp = await query<{ total: string }>(
    'SELECT COALESCE(SUM(points), 0)::text AS total FROM xp_log WHERE user_id = $1',
    [user.id],
  );
  const totalXp = Number(xp.rows[0]?.total ?? 0);
  const { level, title } = levelFor(totalXp);
  // valid_until vem do Postgres como Date (coluna DATE), não como string
  const rawValid = user.valid_until as unknown as string | Date | null;
  const validUntil = rawValid
    ? new Date(typeof rawValid === 'string' ? `${rawValid}T12:00:00` : rawValid).toLocaleDateString('pt-BR')
    : '—';

  return (
    <>
      <Nav user={user} active="/carteirinha" />
      <div className="container">
        <div className="no-print">
          <h2 style={{ color: 'var(--khaki)', marginBottom: 4 }}>Minha carteirinha</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Carteirinha digital de operador do RAAS. Baixe em PNG ou imprima.
            Validade e classe são definidas no momento da aprovação pelo ADM.
          </p>
        </div>
        <CardGenerator
          data={{
            displayName: user.display_name,
            memberNumber: user.member_number ?? '—',
            className: user.class,
            validUntil,
            level,
            levelTitle: title,
            xp: totalXp,
          }}
        />
      </div>
    </>
  );
}
