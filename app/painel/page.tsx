import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import { getSessionUser, levelFor } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureSeed } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export default async function PainelPage() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) redirect('/');
  if (user.must_change_password) redirect('/trocar-senha');
  if (user.role === 'admin') redirect('/admin');

  if (user.status === 'pending') {
    return (
      <>
        <Nav user={user} active="/painel" />
        <div className="container">
          <div className="card" style={{ marginTop: 24 }}>
            <h2>Cadastro em análise</h2>
            <p>
              Olá, <strong>{user.display_name}</strong>. O seu cadastro foi recebido e está
              aguardando a aprovação de um ADM. Assim que aprovarem, você vira membro do time
              e libera a carteirinha, os jogos, o ranking e as armas.
            </p>
            <p className="muted small">
              Se demorar, fale com um dos ADMs no WhatsApp (a lista está no manual).
            </p>
          </div>
        </div>
      </>
    );
  }

  const xp = await query<{ total: string }>(
    'SELECT COALESCE(SUM(points), 0)::text AS total FROM xp_log WHERE user_id = $1',
    [user.id],
  );
  const totalXp = Number(xp.rows[0]?.total ?? 0);
  const { level, title } = levelFor(totalXp);
  const history = await query<{ points: number; reason: string; created_at: string }>(
    'SELECT points, reason, created_at FROM xp_log WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10',
    [user.id],
  );
  const weapons = await query<{ id: number; name: string }>(
    'SELECT id, name FROM weapons WHERE user_id = $1 ORDER BY created_at DESC',
    [user.id],
  );
  const nextEvents = await query<{ id: number; title: string; event_date: string; location: string | null }>(
    'SELECT id, title, event_date, location FROM events WHERE event_date >= CURRENT_DATE ORDER BY event_date ASC LIMIT 5',
  );
  const validUntil = user.valid_until
    ? new Date(user.valid_until + 'T12:00:00').toLocaleDateString('pt-BR')
    : '—';

  return (
    <>
      <Nav user={user} active="/painel" />
      <div className="container">
        <div className="card">
          <h2>Meu painel — {user.display_name}</h2>
          <p>
            <span className="badge">Nº {user.member_number ?? '—'}</span>{' '}
            <span className="badge">Classe {user.class}</span>{' '}
            <span className="badge">Nv. {level} · {title}</span>{' '}
            <span className="badge badge-gold">{totalXp} XP</span>{' '}
            <span className="badge">Validade {validUntil}</span>
          </p>
          <p>
            <a href="/carteirinha">Ver minha carteirinha</a>{' · '}
            <a href="/trocar-senha">Trocar minha senha</a>{' · '}
            <a href={`/perfil/${user.id}`}>Ver meu perfil público</a>
          </p>
        </div>

        <div className="grid-2">
          <div className="card">
            <h2>Próximos jogos</h2>
            {nextEvents.rows.length === 0 && <p className="muted">Nenhum jogo marcado.</p>}
            <ul>
              {nextEvents.rows.map((e) => (
                <li key={e.id}>
                  <a href="/jogos">{e.title}</a> —{' '}
                  {new Date(e.event_date + 'T12:00:00').toLocaleDateString('pt-BR')}
                  {e.location ? ` · ${e.location}` : ''}
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h2>Minhas armas ({weapons.rows.length})</h2>
            {weapons.rows.length === 0 && <p className="muted">Nenhuma arma cadastrada.</p>}
            <ul>
              {weapons.rows.map((w) => (
                <li key={w.id}><a href="/armas">{w.name}</a></li>
              ))}
            </ul>
            <p><a href="/armas">Cadastrar arma</a></p>
          </div>
        </div>

        <div className="card">
          <h2>Meu XP — últimas movimentações</h2>
          {history.rows.length === 0 && <p className="muted">Nenhum XP lançado ainda.</p>}
          <table>
            <tbody>
              {history.rows.map((h, i) => (
                <tr key={i}>
                  <td><strong>+{h.points} XP</strong></td>
                  <td>{h.reason}</td>
                  <td className="muted small">{new Date(h.created_at).toLocaleDateString('pt-BR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
