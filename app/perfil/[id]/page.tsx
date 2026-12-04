import { notFound, redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import { getSessionUser, formatPhone, levelFor } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureSeed } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export default async function PerfilPage({ params }: { params: { id: string } }) {
  await ensureSeed();
  const viewer = await getSessionUser();
  if (!viewer) redirect('/');
  if (viewer.must_change_password) redirect('/trocar-senha');
  if (viewer.status === 'pending') redirect('/painel');

  const id = Number(params.id);
  if (!id) notFound();
  const { rows } = await query<{
    id: number; display_name: string; member_number: string | null;
    class: string; valid_until: string | null; phone: string | null; role: string;
  }>(
    "SELECT id, display_name, member_number, class, valid_until, phone, role FROM users WHERE id = $1 AND status = 'active'",
    [id],
  );
  const person = rows[0];
  if (!person) notFound();

  const xp = await query<{ total: string }>(
    'SELECT COALESCE(SUM(points), 0)::text AS total FROM xp_log WHERE user_id = $1',
    [id],
  );
  const totalXp = Number(xp.rows[0]?.total ?? 0);
  const { level, title } = levelFor(totalXp);

  const weapons = await query<{
    id: number; name: string; brand: string | null; model: string | null;
  }>('SELECT id, name, brand, model FROM weapons WHERE user_id = $1 ORDER BY created_at DESC', [id]);
  const chronos = await query<{
    weapon_id: number; fps: string | null; joules: string | null; measured_at: string; measured_by: string;
  }>(
    `SELECT c.* FROM chrono_measurements c
     JOIN weapons w ON w.id = c.weapon_id WHERE w.user_id = $1
     ORDER BY c.measured_at DESC`,
    [id],
  );
  const chronoMap = new Map<number, typeof chronos.rows>();
  for (const c of chronos.rows) {
    const list = chronoMap.get(c.weapon_id) ?? [];
    list.push(c);
    chronoMap.set(c.weapon_id, list);
  }
  const mvpWins = await query<{ c: string }>(
    'SELECT COUNT(*)::text AS c FROM mvp_votes WHERE voted_id = $1',
    [id],
  );

  return (
    <>
      <Nav user={viewer} active="" />
      <div className="container">
        <div className="card">
          <h2>{person.display_name}</h2>
          <p>
            <span className="badge">{person.role === 'admin' ? 'ADM' : 'Operador'}</span>{' '}
            <span className="badge">Classe {person.class}</span>{' '}
            <span className="badge">Nv. {level} · {title}</span>{' '}
            <span className="badge badge-gold">{totalXp} XP</span>
          </p>
          <p className="muted">
            {person.member_number ? `Nº de membro ${person.member_number} · ` : ''}
            {person.valid_until
              ? `Carteirinha válida até ${new Date(person.valid_until + 'T12:00:00').toLocaleDateString('pt-BR')} · `
              : ''}
            {person.phone ? `WhatsApp ${formatPhone(person.phone)}` : ''}
          </p>
          <p className="muted">Votos de MVP recebidos: <strong>{mvpWins.rows[0]?.c ?? '0'}</strong></p>
        </div>

        <div className="card">
          <h2>Armas ({weapons.rows.length})</h2>
          {weapons.rows.length === 0 && <p className="muted">Nenhuma arma cadastrada.</p>}
          {weapons.rows.map((w) => {
            const list = chronoMap.get(w.id) ?? [];
            return (
              <div key={w.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
                <strong>{w.name}</strong> {[w.brand, w.model].filter(Boolean).join(' · ')}
                {list.length === 0 ? (
                  <p className="small"><span className="badge badge-red">Aguardando cronagem</span></p>
                ) : (
                  <ul className="small" style={{ margin: '6px 0' }}>
                    {list.map((c, i) => (
                      <li key={i}>
                        Cronagem {new Date(c.measured_at + 'T12:00:00').toLocaleDateString('pt-BR')}
                        {c.fps ? ` · ${c.fps} FPS` : ''}
                        {c.joules ? ` · ${c.joules} J` : ''}
                        {` · medida por ${c.measured_by}`}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
