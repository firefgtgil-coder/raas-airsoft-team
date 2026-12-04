import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import { getSessionUser, levelFor } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureSeed } from '@/lib/seed';

export const dynamic = 'force-dynamic';

type RankRow = {
  id: number;
  display_name: string;
  member_number: string | null;
  class: string;
  total: number;
};

async function rankingFor(year: number, month?: number): Promise<RankRow[]> {
  const from = month
    ? `${year}-${String(month).padStart(2, '0')}-01`
    : `${year}-01-01`;
  const to = month
    ? month === 12
      ? `${year + 1}-01-01`
      : `${year}-${String(month + 1).padStart(2, '0')}-01`
    : `${year + 1}-01-01`;
  const { rows } = await query<RankRow>(
    `SELECT u.id, u.display_name, u.member_number, u.class,
            COALESCE(SUM(x.points), 0)::int AS total
     FROM users u
     LEFT JOIN xp_log x ON x.user_id = u.id AND x.created_at >= $1 AND x.created_at < $2
     WHERE u.role = 'operator' AND u.status = 'active'
     GROUP BY u.id
     ORDER BY total DESC, u.display_name ASC`,
    [from, to],
  );
  return rows;
}

export default async function RankingPage() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) redirect('/');
  if (user.must_change_password) redirect('/trocar-senha');
  if (user.status === 'pending') redirect('/painel');

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthly = await rankingFor(year, month);
  const annual = await rankingFor(year);
  const lastYear = await rankingFor(year - 1);
  const king = lastYear.find((r) => r.total > 0) ?? null;
  // Soldado Cego: o último do ranking anual (menor pontuação), espelho do Rei do RAAS.
  // Só vale quando há ao menos 2 operadores com XP no período.
  function lastScorer(rows: RankRow[]): RankRow | null {
    const scored = rows.filter((r) => r.total > 0);
    if (scored.length < 2) return null;
    return scored[scored.length - 1];
  }
  const blindAnnual = lastScorer(annual);
  const blindLastYear = lastScorer(lastYear);
  const monthName = now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const userId = user.id;

  function renderRows(rows: RankRow[], blindId?: number | null) {
    if (rows.every((r) => r.total === 0)) {
      return <p className="muted">Nenhum XP lançado neste período ainda.</p>;
    }
    return (
      <table>
        <thead><tr><th>#</th><th>Operador</th><th>Classe</th><th>Nível</th><th>XP</th></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const { level, title } = levelFor(r.total);
            return (
              <tr key={r.id} style={r.id === userId ? { background: '#1d1d1d' } : undefined}>
                <td>{i + 1}º</td>
                <td>
                  <a href={`/perfil/${r.id}`}>{r.display_name}</a>
                  {r.member_number ? <span className="muted small"> · {r.member_number}</span> : ''}
                  {blindId === r.id ? <span className="badge"> 🙈 Soldado Cego</span> : null}
                </td>
                <td>{r.class}</td>
                <td>Nv. {level} · {title}</td>
                <td><strong>{r.total}</strong></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  return (
    <>
      <Nav user={user} active="/ranking" />
      <div className="container">
        {king && (
          <div className="card" style={{ borderColor: 'var(--gold)' }}>
            <h2>👑 Rei do RAAS {year - 1}</h2>
            <p>
              <strong>{king.display_name}</strong> foi o primeiro do ranking anual de {year - 1},
              com <strong>{king.total} XP</strong>. Coroado Rei do RAAS.
            </p>
          </div>
        )}
        {blindLastYear && (
          <div className="card" style={{ borderColor: 'var(--khaki)' }}>
            <h2>🙈 Soldado Cego {year - 1}</h2>
            <p>
              <strong>{blindLastYear.display_name}</strong> foi o último do ranking anual de {year - 1},
              com <strong>{blindLastYear.total} XP</strong>. Levou o prêmio de Soldado Cego.
            </p>
          </div>
        )}
        <div className="card">
          <h2>Ranking mensal — {monthName}</h2>
          {renderRows(monthly)}
        </div>
        <div className="card">
          <h2>Ranking anual — {year}</h2>
          <p className="muted small">
            No fim do ano, o primeiro do ranking anual é coroado Rei do RAAS
            e o último leva o prêmio de Soldado Cego.
          </p>
          {renderRows(annual, blindAnnual?.id ?? null)}
        </div>
      </div>
    </>
  );
}
