import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureSeed } from '@/lib/seed';
import { addWeaponAction } from '@/lib/actions';

export const dynamic = 'force-dynamic';

type WeaponRow = {
  id: number;
  user_id: number;
  owner: string;
  name: string;
  brand: string | null;
  model: string | null;
  created_at: string;
};

type ChronoRow = {
  weapon_id: number;
  fps: string | null;
  joules: string | null;
  measured_at: string;
  measured_by: string;
};

export default async function ArmasPage() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) redirect('/');
  if (user.must_change_password) redirect('/trocar-senha');
  if (user.status === 'pending') redirect('/painel');

  const weapons = await query<WeaponRow>(
    `SELECT w.*, u.display_name AS owner FROM weapons w
     JOIN users u ON u.id = w.user_id
     ORDER BY w.created_at DESC`,
  );
  const chronos = await query<ChronoRow>(
    'SELECT * FROM chrono_measurements ORDER BY measured_at DESC, id DESC',
  );
  const chronoMap = new Map<number, ChronoRow[]>();
  for (const c of chronos.rows) {
    const list = chronoMap.get(c.weapon_id) ?? [];
    list.push(c);
    chronoMap.set(c.weapon_id, list);
  }
  const mine = weapons.rows.filter((w) => w.user_id === user.id);
  const others = weapons.rows.filter((w) => w.user_id !== user.id);
  const userId = user.id;

  function renderWeapon(w: WeaponRow) {
    const list = chronoMap.get(w.id) ?? [];
    return (
      <div key={w.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
        <strong>{w.name}</strong>
        {[w.brand, w.model].filter(Boolean).join(' · ')}
        {w.user_id !== userId && <span className="muted small"> — {w.owner}</span>}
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
  }

  return (
    <>
      <Nav user={user} active="/armas" />
      <div className="container">
        <div className="card">
          <h2>Cadastrar arma</h2>
          <p className="muted small">
            Ao cadastrar, chega um aviso para todos os ADMs e a arma entra na fila de cronagem.
            Todo equipamento adquirido deve ser cronado.
          </p>
          <form action={addWeaponAction}>
            <label htmlFor="name">Arma</label>
            <input id="name" name="name" placeholder="ex.: M4 AEG" required />
            <div className="grid-2">
              <div>
                <label htmlFor="brand">Marca</label>
                <input id="brand" name="brand" placeholder="ex.: Rossi" />
              </div>
              <div>
                <label htmlFor="model">Modelo</label>
                <input id="model" name="model" placeholder="ex.: CM16" />
              </div>
            </div>
            <button className="btn" type="submit">Cadastrar arma</button>
          </form>
        </div>

        <div className="card">
          <h2>Minhas armas ({mine.length})</h2>
          {mine.length === 0 && <p className="muted">Você ainda não cadastrou armas.</p>}
          {mine.map(renderWeapon)}
        </div>

        <div className="card">
          <h2>Armas do time ({others.length})</h2>
          {others.length === 0 && <p className="muted">Nenhuma arma de outros operadores ainda.</p>}
          {others.map(renderWeapon)}
        </div>
      </div>
    </>
  );
}
