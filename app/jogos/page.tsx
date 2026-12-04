import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureSeed } from '@/lib/seed';
import { rsvpAction, voteMvpAction } from '@/lib/actions';

export const dynamic = 'force-dynamic';

type EventRow = {
  id: number;
  title: string;
  event_date: string;
  location: string | null;
  created_at: string;
};

type MemberRow = { id: number; display_name: string };

export default async function JogosPage() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) redirect('/');
  if (user.must_change_password) redirect('/trocar-senha');
  if (user.status === 'pending') redirect('/painel');

  const events = await query<EventRow>(
    'SELECT * FROM events ORDER BY event_date DESC, id DESC',
  );
  const members = await query<MemberRow>(
    "SELECT id, display_name FROM users WHERE role = 'operator' AND status = 'active' ORDER BY display_name",
  );
  const myRsvps = await query<{ event_id: number; going: boolean }>(
    'SELECT event_id, going FROM rsvps WHERE user_id = $1',
    [user.id],
  );
  const myVotes = await query<{ event_id: number; voted_id: number }>(
    'SELECT event_id, voted_id FROM mvp_votes WHERE voter_id = $1',
    [user.id],
  );
  const rsvpMap = new Map(myRsvps.rows.map((r) => [r.event_id, r.going]));
  const voteMap = new Map(myVotes.rows.map((v) => [v.event_id, v.voted_id]));

  // listas de presença e votos por evento
  const attendees = await query<{ event_id: number; display_name: string }>(
    `SELECT r.event_id, u.display_name FROM rsvps r
     JOIN users u ON u.id = r.user_id
     WHERE r.going = TRUE ORDER BY u.display_name`,
  );
  const attMap = new Map<number, string[]>();
  for (const a of attendees.rows) {
    const list = attMap.get(a.event_id) ?? [];
    list.push(a.display_name);
    attMap.set(a.event_id, list);
  }
  const votes = await query<{ event_id: number; display_name: string; c: string }>(
    `SELECT v.event_id, u.display_name, COUNT(*)::text AS c FROM mvp_votes v
     JOIN users u ON u.id = v.voted_id
     GROUP BY v.event_id, u.display_name ORDER BY COUNT(*) DESC`,
  );
  const voteMapByEvent = new Map<number, Array<{ name: string; count: number }>>();
  for (const v of votes.rows) {
    const list = voteMapByEvent.get(v.event_id) ?? [];
    list.push({ name: v.display_name, count: Number(v.c) });
    voteMapByEvent.set(v.event_id, list);
  }

  return (
    <>
      <Nav user={user} active="/jogos" />
      <div className="container">
        <h2 style={{ color: 'var(--khaki)' }}>Próximos jogos</h2>
        {events.rows.length === 0 && (
          <div className="card">
            <p className="muted">Nenhum jogo marcado ainda. Os ADMs criam os jogos no painel ADM.</p>
          </div>
        )}
        {events.rows.map((ev) => {
          const date = new Date(ev.event_date + 'T12:00:00').toLocaleDateString('pt-BR');
          const going = rsvpMap.get(ev.id);
          const myVote = voteMap.get(ev.id);
          const present = attMap.get(ev.id) ?? [];
          const tally = voteMapByEvent.get(ev.id) ?? [];
          const isPast = new Date(ev.event_date) < new Date(new Date().toDateString());
          return (
            <div className="card" key={ev.id}>
              <h2>{ev.title}</h2>
              <p>
                <strong>{date}</strong>
                {ev.location ? ` · ${ev.location}` : ''}
                {isPast ? ' · encerrado' : ''}
              </p>

              <p><strong>Presença ({present.length})</strong></p>
              {present.length === 0 ? (
                <p className="muted small">Ninguém confirmou ainda.</p>
              ) : (
                <p>{present.join(' · ')}</p>
              )}
              <form action={rsvpAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input type="hidden" name="event_id" value={ev.id} />
                <input type="hidden" name="going" value="1" />
                <button className="btn btn-small" type="submit">
                  {going === true ? '✓ Vou (confirmado)' : 'Confirmar presença'}
                </button>
              </form>
              <form action={rsvpAction} style={{ display: 'inline' }}>
                <input type="hidden" name="event_id" value={ev.id} />
                <input type="hidden" name="going" value="0" />
                <button className="btn btn-secondary btn-small" type="submit">
                  {going === false ? '✓ Não vou (confirmado)' : 'Não vou'}
                </button>
              </form>

              <div style={{ marginTop: 16 }}>
                <p><strong>MVP da semana</strong></p>
                {tally.length > 0 && (
                  <p className="small">
                    {tally.map((t) => `${t.name} (${t.count})`).join(' · ')}
                  </p>
                )}
                <form action={voteMvpAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
                  <input type="hidden" name="event_id" value={ev.id} />
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <label htmlFor={`mvp-${ev.id}`}>Vote no MVP do jogo</label>
                    <select id={`mvp-${ev.id}`} name="voted_id" defaultValue={myVote ?? ''} required>
                      <option value="">Escolha um operador</option>
                      {members.rows
                        .filter((m) => m.id !== user.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>{m.display_name}</option>
                        ))}
                    </select>
                  </div>
                  <button className="btn btn-small" type="submit">
                    {myVote ? 'Trocar meu voto' : 'Votar'}
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
