import { redirect } from 'next/navigation';
import Nav from '@/components/Nav';
import { getSessionUser, formatPhone } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureSeed, getSetting, listAdmins } from '@/lib/seed';
import {
  addAdminAction,
  addChronoAction,
  approveOperatorAction,
  createEventAction,
  grantXpAction,
  markNotificationsReadAction,
  rejectOperatorAction,
  removeAdminAction,
  resetPasswordAction,
  setUserStatusAction,
  updateAdminPhoneAction,
  updateOperatorClassAction,
  updateSettingsAction,
} from '@/lib/actions';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) redirect('/');
  if (user.must_change_password) redirect('/trocar-senha');
  if (user.role !== 'admin') redirect('/painel');

  const fee = await getSetting('monthly_fee', 'R$ 20,00');
  const due = await getSetting('fee_due', 'até o último dia do mês');
  const financeName = await getSetting('finance_admin_name', 'Aleixo');
  const admins = await listAdmins();

  const pending = await query<{
    id: number; display_name: string; phone: string | null; username: string; created_at: string;
  }>("SELECT id, display_name, phone, username, created_at FROM users WHERE role = 'operator' AND status = 'pending' ORDER BY created_at ASC");

  const operators = await query<{
    id: number; display_name: string; username: string; status: string; class: string;
    member_number: string | null; valid_until: string | null;
  }>("SELECT id, display_name, username, status, class, member_number, valid_until FROM users WHERE role = 'operator' ORDER BY display_name ASC");

  const notifications = await query<{
    id: number; type: string; message: string; is_read: boolean; created_at: string;
  }>('SELECT * FROM admin_notifications ORDER BY is_read ASC, created_at DESC LIMIT 30');

  const unread = notifications.rows.filter((n) => !n.is_read).length;

  const chronoQueue = await query<{
    id: number; name: string; brand: string | null; model: string | null; owner: string;
  }>(
    `SELECT w.id, w.name, w.brand, w.model, u.display_name AS owner FROM weapons w
     JOIN users u ON u.id = w.user_id
     WHERE NOT EXISTS (SELECT 1 FROM chrono_measurements c WHERE c.weapon_id = w.id)
     ORDER BY w.created_at ASC`,
  );

  const events = await query<{ id: number; title: string; event_date: string; location: string | null }>(
    'SELECT * FROM events ORDER BY event_date DESC LIMIT 10',
  );

  const resetRequests = await query<{
    id: number; display_name: string; username: string; user_id: number; created_at: string;
  }>(
    `SELECT r.id, r.user_id, r.created_at, u.display_name, u.username
     FROM password_reset_requests r JOIN users u ON u.id = r.user_id
     WHERE r.status = 'open' ORDER BY r.created_at ASC`,
  );

  const adminUsers = await query<{ id: number; display_name: string; admin_id: number | null }>(
    "SELECT id, display_name, admin_id FROM users WHERE role = 'admin' ORDER BY display_name ASC",
  );
  const adminUserByAdminId = new Map(adminUsers.rows.map((u) => [u.admin_id, u]));

  return (
    <>
      <Nav user={user} active="/admin" />
      <div className="container">
        <h2 style={{ color: 'var(--khaki)' }}>Painel ADM</h2>
        <p className="muted">
          Cadastros pendentes: <strong>{pending.rows.length}</strong> · Operadores: <strong>{operators.rows.length}</strong> ·{' '}
          Armas aguardando cronagem: <strong>{chronoQueue.rows.length}</strong> · Avisos não lidos: <strong>{unread}</strong>
        </p>

        <div className="card">
          <h2>Avisos</h2>
          {notifications.rows.length === 0 && <p className="muted">Nenhum aviso.</p>}
          <ul>
            {notifications.rows.map((n) => (
              <li key={n.id} style={n.is_read ? { color: 'var(--muted)' } : undefined}>
                <span className="badge">{n.type}</span> {n.message}{' '}
                <span className="small muted">{new Date(n.created_at).toLocaleString('pt-BR')}</span>
              </li>
            ))}
          </ul>
          {unread > 0 && (
            <form action={markNotificationsReadAction}>
              <button className="btn btn-secondary btn-small" type="submit">Marcar todos como lidos</button>
            </form>
          )}
        </div>

        <div className="card">
          <h2>Aprovar cadastros ({pending.rows.length})</h2>
          {pending.rows.length === 0 && <p className="muted">Nenhum cadastro aguardando aprovação.</p>}
          {pending.rows.map((p) => (
            <div key={p.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
              <strong>{p.display_name}</strong> · {formatPhone(p.phone)} · @{p.username} ·{' '}
              <span className="muted small">{new Date(p.created_at).toLocaleDateString('pt-BR')}</span>
              <form action={approveOperatorAction} style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'end' }}>
                <input type="hidden" name="user_id" value={p.id} />
                <div>
                  <label htmlFor={`class-${p.id}`}>Classe ao aprovar</label>
                  <select id={`class-${p.id}`} name="class" defaultValue="Operador">
                    <option>Operador</option>
                    <option>Recruta</option>
                    <option>Assault</option>
                    <option>Suporte</option>
                    <option>Sniper</option>
                  </select>
                </div>
                <button className="btn btn-small" type="submit">Aprovar</button>
              </form>
              <form action={rejectOperatorAction} style={{ marginTop: 6 }}>
                <input type="hidden" name="user_id" value={p.id} />
                <button className="btn btn-ghost btn-small" type="submit">Recusar</button>
              </form>
            </div>
          ))}
        </div>

        <div className="card">
          <h2>Avisos e cronagem — fila de cronagem ({chronoQueue.rows.length})</h2>
          {chronoQueue.rows.length === 0 && <p className="muted">Nenhuma arma aguardando cronagem.</p>}
          {chronoQueue.rows.map((w) => (
            <div key={w.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
              <strong>{w.name}</strong> {[w.brand, w.model].filter(Boolean).join(' · ')} — {w.owner}
              <form action={addChronoAction} style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'end' }}>
                <input type="hidden" name="weapon_id" value={w.id} />
                <div>
                  <label htmlFor={`fps-${w.id}`}>FPS</label>
                  <input id={`fps-${w.id}`} name="fps" type="number" step="0.1" placeholder="ex.: 380" />
                </div>
                <div>
                  <label htmlFor={`j-${w.id}`}>Joules</label>
                  <input id={`j-${w.id}`} name="joules" type="number" step="0.01" placeholder="ex.: 1.50" />
                </div>
                <div>
                  <label htmlFor={`d-${w.id}`}>Data da medição</label>
                  <input id={`d-${w.id}`} name="measured_at" type="date" required />
                </div>
                <button className="btn btn-small" type="submit">Lançar medição</button>
              </form>
            </div>
          ))}
        </div>

        <div className="card">
          <h2>Criar jogo</h2>
          <form action={createEventAction}>
            <label htmlFor="title">Título do jogo</label>
            <input id="title" name="title" placeholder="ex.: Jogo de domingo — Campo RAAS" required />
            <div className="grid-2">
              <div>
                <label htmlFor="event_date">Data</label>
                <input id="event_date" name="event_date" type="date" required />
              </div>
              <div>
                <label htmlFor="location">Local</label>
                <input id="location" name="location" placeholder="ex.: Campo RAAS" />
              </div>
            </div>
            <button className="btn" type="submit">Criar jogo</button>
          </form>
          {events.rows.length > 0 && (
            <ul style={{ marginTop: 12 }}>
              {events.rows.map((e) => (
                <li key={e.id}>
                  {e.title} — {new Date(e.event_date + 'T12:00:00').toLocaleDateString('pt-BR')}
                  {e.location ? ` · ${e.location}` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <h2>Lançar XP</h2>
          <form action={grantXpAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label htmlFor="xp-user">Operador</label>
              <select id="xp-user" name="user_id" required>
                <option value="">Escolha</option>
                {operators.rows.filter((o) => o.status === 'active').map((o) => (
                  <option key={o.id} value={o.id}>{o.display_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="xp-points">Pontos</label>
              <input id="xp-points" name="points" type="number" placeholder="ex.: 50" required />
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <label htmlFor="xp-reason">Motivo</label>
              <input id="xp-reason" name="reason" placeholder="ex.: MVP da semana" required />
            </div>
            <button className="btn btn-small" type="submit">Lançar XP</button>
          </form>
        </div>

        <div className="card">
          <h2>Pedidos de redefinição de senha ({resetRequests.rows.length})</h2>
          {resetRequests.rows.length === 0 && <p className="muted">Nenhum pedido aberto.</p>}
          {resetRequests.rows.map((r) => (
            <div key={r.id} style={{ borderBottom: '1px solid var(--line)', padding: '10px 0' }}>
              <strong>{r.display_name}</strong> (@{r.username}) —{' '}
              <span className="muted small">{new Date(r.created_at).toLocaleString('pt-BR')}</span>
              <form action={resetPasswordAction} style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'end' }}>
                <input type="hidden" name="user_id" value={r.user_id} />
                <div>
                  <label htmlFor={`tmp-${r.user_id}`}>Senha temporária</label>
                  <input id={`tmp-${r.user_id}`} name="temp_password" type="text" placeholder="mín. 6 caracteres" required />
                </div>
                <button className="btn btn-small" type="submit">Redefinir senha</button>
              </form>
              <p className="small muted">A pessoa entra com a senha temporária e cria a senha definitiva.</p>
            </div>
          ))}
        </div>

        <div className="card">
          <h2>ADMs</h2>
          <table>
            <thead><tr><th>Nome</th><th>Função</th><th>Telefone</th><th>Senha criada?</th><th>Ações</th></tr></thead>
            <tbody>
              {admins.map((a) => {
                const linked = adminUserByAdminId.get(a.id);
                return (
                  <tr key={a.id}>
                    <td><strong>{a.name}</strong></td>
                    <td>{a.role}</td>
                    <td>
                      <form action={updateAdminPhoneAction} style={{ display: 'flex', gap: 6 }}>
                        <input type="hidden" name="admin_id" value={a.id} />
                        <input name="phone" defaultValue={a.phone} style={{ width: 130 }} />
                        <button className="btn btn-secondary btn-small" type="submit">Salvar</button>
                      </form>
                    </td>
                    <td>{a.claimed_at ? <span className="badge badge-green">Sim</span> : <span className="badge badge-red">Ainda não</span>}</td>
                    <td>
                      {linked && (
                        <form action={resetPasswordAction} style={{ display: 'flex', gap: 6 }}>
                          <input type="hidden" name="user_id" value={linked.id} />
                          <input name="temp_password" placeholder="nova senha temp." style={{ width: 130 }} required />
                          <button className="btn btn-secondary btn-small" type="submit">Redefinir</button>
                        </form>
                      )}
                      {!a.claimed_at && (
                        <form action={removeAdminAction} style={{ marginTop: 6 }}>
                          <input type="hidden" name="admin_id" value={a.id} />
                          <button className="btn btn-ghost btn-small" type="submit">Remover</button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <h3 style={{ marginTop: 18 }}>Adicionar ADM</h3>
          <form action={addAdminAction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
            <div>
              <label htmlFor="an-name">Nome</label>
              <input id="an-name" name="name" placeholder="Nome do ADM" required />
            </div>
            <div>
              <label htmlFor="an-phone">Telefone</label>
              <input id="an-phone" name="phone" placeholder="(12) 99999-9999" required />
            </div>
            <div>
              <label htmlFor="an-role">Função</label>
              <input id="an-role" name="role" placeholder="ADM" defaultValue="ADM" />
            </div>
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', margin: 0 }}>
              <input type="checkbox" name="is_finance" style={{ width: 'auto' }} /> Financeiro
            </label>
            <button className="btn btn-small" type="submit">Adicionar</button>
          </form>
        </div>

        <div className="card">
          <h2>Operadores ({operators.rows.length})</h2>
          <table>
            <thead><tr><th>Nome</th><th>Usuário</th><th>Nº</th><th>Classe</th><th>Status</th><th>Ações</th></tr></thead>
            <tbody>
              {operators.rows.map((o) => (
                <tr key={o.id}>
                  <td><a href={`/perfil/${o.id}`}>{o.display_name}</a></td>
                  <td>@{o.username}</td>
                  <td>{o.member_number ?? '—'}</td>
                  <td>
                    <form action={updateOperatorClassAction} style={{ display: 'flex', gap: 6 }}>
                      <input type="hidden" name="user_id" value={o.id} />
                      <input name="class" defaultValue={o.class} style={{ width: 100 }} />
                      <button className="btn btn-secondary btn-small" type="submit">Salvar</button>
                    </form>
                  </td>
                  <td>
                    {o.status === 'active' && <span className="badge badge-green">Ativo</span>}
                    {o.status === 'pending' && <span className="badge badge-gold">Pendente</span>}
                    {o.status === 'inactive' && <span className="badge badge-red">Inativo</span>}
                  </td>
                  <td>
                    <form action={resetPasswordAction} style={{ display: 'flex', gap: 6 }}>
                      <input type="hidden" name="user_id" value={o.id} />
                      <input name="temp_password" placeholder="senha temp." style={{ width: 110 }} required />
                      <button className="btn btn-secondary btn-small" type="submit">Redefinir senha</button>
                    </form>
                    {o.status === 'active' && (
                      <form action={setUserStatusAction} style={{ marginTop: 6 }}>
                        <input type="hidden" name="user_id" value={o.id} />
                        <input type="hidden" name="status" value="inactive" />
                        <button className="btn btn-ghost btn-small" type="submit">Desativar</button>
                      </form>
                    )}
                    {o.status === 'inactive' && (
                      <form action={setUserStatusAction} style={{ marginTop: 6 }}>
                        <input type="hidden" name="user_id" value={o.id} />
                        <input type="hidden" name="status" value="active" />
                        <button className="btn btn-secondary btn-small" type="submit">Reativar</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>Configurações do time</h2>
          <form action={updateSettingsAction}>
            <label htmlFor="monthly_fee">Mensalidade</label>
            <input id="monthly_fee" name="monthly_fee" defaultValue={fee} />
            <label htmlFor="fee_due">Vencimento</label>
            <input id="fee_due" name="fee_due" defaultValue={due} />
            <label htmlFor="finance_admin_name">ADM do financeiro</label>
            <input id="finance_admin_name" name="finance_admin_name" defaultValue={financeName} />
            <button className="btn" type="submit">Salvar configurações</button>
          </form>
          <p style={{ marginTop: 14 }}>
            <a href="/trocar-senha">Trocar a minha senha</a>
          </p>
        </div>
      </div>
    </>
  );
}
