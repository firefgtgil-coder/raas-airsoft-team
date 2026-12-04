'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { query } from './db';
import {
  createSession,
  destroySession,
  getSessionUser,
  hashPassword,
  verifyPassword,
  type UserRow,
} from './auth';
import { ensureSeed, listUnclaimedAdmins } from './seed';

export type ActionState = { ok: boolean; error?: string; message?: string };

function err(message: string): ActionState {
  return { ok: false, error: message };
}

async function requireAdmin(): Promise<UserRow> {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin' || user.status !== 'active') {
    redirect('/');
  }
  return user;
}

/* ------------------------- autenticação ------------------------- */

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await ensureSeed();
  const username = String(formData.get('username') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!username || !password) return err('Informe usuário e senha.');
  const { rows } = await query<UserRow>(
    'SELECT * FROM users WHERE username = $1',
    [username],
  );
  const user = rows[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return err('Usuário ou senha incorretos.');
  }
  if (user.status === 'inactive') return err('Conta desativada. Fale com um ADM.');
  await createSession(user.id);
  if (user.must_change_password) redirect('/trocar-senha');
  redirect(user.role === 'admin' ? '/admin' : '/painel');
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect('/');
}

export async function claimAdminAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await ensureSeed();
  const adminId = Number(formData.get('admin_id'));
  const username = String(formData.get('username') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const password2 = String(formData.get('password2') ?? '');
  if (!adminId || !username || !password) {
    return err('Escolha um nome e crie usuário e senha.');
  }
  if (username.length < 3) return err('O usuário precisa ter ao menos 3 letras.');
  if (password.length < 6) return err('A senha precisa ter ao menos 6 caracteres.');
  if (password !== password2) return err('As senhas não conferem.');
  const { rows } = await query<{ id: number; name: string; phone: string; claimed_at: string | null }>(
    'SELECT * FROM admins WHERE id = $1',
    [adminId],
  );
  const admin = rows[0];
  if (!admin) return err('ADM não encontrado.');
  if (admin.claimed_at) return err('Este ADM já criou a senha dele.');
  const taken = await query('SELECT 1 FROM users WHERE username = $1', [username]);
  if (taken.rows.length) return err('Este usuário já existe. Escolha outro.');
  const hash = await hashPassword(password);
  const created = await query<{ id: number }>(
    `INSERT INTO users (username, password_hash, role, status, display_name, phone, admin_id)
     VALUES ($1, $2, 'admin', 'active', $3, $4, $5) RETURNING id`,
    [username, hash, admin.name, admin.phone, admin.id],
  );
  await query('UPDATE admins SET claimed_at = now(), user_id = $1 WHERE id = $2', [
    created.rows[0].id,
    admin.id,
  ]);
  await createSession(created.rows[0].id);
  redirect('/admin');
}

export async function registerOperatorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await ensureSeed();
  const displayName = String(formData.get('display_name') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').replace(/\D/g, '');
  const username = String(formData.get('username') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const password2 = String(formData.get('password2') ?? '');
  if (!displayName || !phone || !username || !password) {
    return err('Preencha nome, telefone, usuário e senha.');
  }
  if (username.length < 3) return err('O usuário precisa ter ao menos 3 letras.');
  if (password.length < 6) return err('A senha precisa ter ao menos 6 caracteres.');
  if (password !== password2) return err('As senhas não conferem.');
  const taken = await query('SELECT 1 FROM users WHERE username = $1', [username]);
  if (taken.rows.length) return err('Este usuário já existe. Escolha outro.');
  const hash = await hashPassword(password);
  const created = await query<{ id: number }>(
    `INSERT INTO users (username, password_hash, role, status, display_name, phone)
     VALUES ($1, $2, 'operator', 'pending', $3, $4) RETURNING id`,
    [username, hash, displayName, phone],
  );
  await query(
    "INSERT INTO admin_notifications (type, message, related_id) VALUES ('cadastro', $1, $2)",
    [`Novo cadastro aguardando aprovação: ${displayName}`, created.rows[0].id],
  );
  await createSession(created.rows[0].id);
  redirect('/painel');
}

/* ------------------------- recuperação de senha ------------------------- */

export async function requestPasswordResetAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await ensureSeed();
  const username = String(formData.get('username') ?? '').trim().toLowerCase();
  if (!username) return err('Informe o seu usuário.');
  const { rows } = await query<UserRow>(
    'SELECT * FROM users WHERE username = $1',
    [username],
  );
  const user = rows[0];
  if (user) {
    await query(
      "INSERT INTO password_reset_requests (user_id) VALUES ($1)",
      [user.id],
    );
    await query(
      "INSERT INTO admin_notifications (type, message, related_id) VALUES ('senha', $1, $2)",
      [`${user.display_name} pediu redefinição de senha.`, user.id],
    );
  }
  // Resposta genérica: não revela se o usuário existe.
  return { ok: true, message: 'Pedido registrado. Avise um ADM para ele redefinir a sua senha no painel.' };
}

export async function changeOwnPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) redirect('/');
  const current = String(formData.get('current') ?? '');
  const next = String(formData.get('password') ?? '');
  const next2 = String(formData.get('password2') ?? '');
  if (user.must_change_password) {
    // troca obrigatória do primeiro acesso / redefinição: não pede a senha atual
    if (next.length < 6) return err('A senha nova precisa ter ao menos 6 caracteres.');
    if (next !== next2) return err('As senhas não conferem.');
    await query(
      'UPDATE users SET password_hash = $1, must_change_password = FALSE WHERE id = $2',
      [await hashPassword(next), user.id],
    );
    redirect(user.role === 'admin' ? '/admin' : '/painel');
  }
  if (!(await verifyPassword(current, user.password_hash))) {
    return err('Senha atual incorreta.');
  }
  if (next.length < 6) return err('A senha nova precisa ter ao menos 6 caracteres.');
  if (next !== next2) return err('As senhas não conferem.');
  await query(
    'UPDATE users SET password_hash = $1 WHERE id = $2',
    [await hashPassword(next), user.id],
  );
  return { ok: true, message: 'Senha trocada com sucesso.' };
}

/* ------------------------- painel ADM ------------------------- */

export async function approveOperatorAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = Number(formData.get('user_id'));
  const klass = String(formData.get('class') ?? 'Operador').trim() || 'Operador';
  const count = await query<{ c: string }>(
    "SELECT COUNT(*)::text AS c FROM users WHERE role = 'operator' AND member_number IS NOT NULL",
  );
  const memberNumber = `RAAS-${String(Number(count.rows[0].c) + 1).padStart(3, '0')}`;
  const validUntil = new Date();
  validUntil.setFullYear(validUntil.getFullYear() + 1);
  await query(
    `UPDATE users SET status = 'active', member_number = $1, class = $2,
     valid_until = $3 WHERE id = $4 AND role = 'operator'`,
    [memberNumber, klass, validUntil.toISOString().slice(0, 10), userId],
  );
  await query(
    "INSERT INTO admin_notifications (type, message, related_id) VALUES ('cadastro', $1, $2)",
    [`Cadastro aprovado por ${admin.display_name}.`, userId],
  );
  revalidatePath('/admin');
}

export async function rejectOperatorAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const userId = Number(formData.get('user_id'));
  await query(
    "UPDATE users SET status = 'inactive' WHERE id = $1 AND role = 'operator'",
    [userId],
  );
  revalidatePath('/admin');
}

export async function setUserStatusAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const userId = Number(formData.get('user_id'));
  const status = String(formData.get('status'));
  if (!['active', 'inactive'].includes(status)) return;
  await query('UPDATE users SET status = $1 WHERE id = $2', [status, userId]);
  revalidatePath('/admin');
}

export async function updateOperatorClassAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const userId = Number(formData.get('user_id'));
  const klass = String(formData.get('class') ?? '').trim();
  if (!klass) return;
  await query('UPDATE users SET class = $1 WHERE id = $2', [klass, userId]);
  revalidatePath('/admin');
  revalidatePath('/painel');
}

export async function resetPasswordAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const userId = Number(formData.get('user_id'));
  const temp = String(formData.get('temp_password') ?? '').trim();
  if (temp.length < 6) return;
  await query(
    'UPDATE users SET password_hash = $1, must_change_password = TRUE WHERE id = $2',
    [await hashPassword(temp), userId],
  );
  await query(
    "UPDATE password_reset_requests SET status = 'done', resolved_at = now() WHERE user_id = $1 AND status = 'open'",
    [userId],
  );
  await query(
    "UPDATE admin_notifications SET is_read = TRUE WHERE type = 'senha' AND related_id = $1",
    [userId],
  );
  revalidatePath('/admin');
}

export async function updateSettingsAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const fee = String(formData.get('monthly_fee') ?? '').trim();
  const due = String(formData.get('fee_due') ?? '').trim();
  const finance = String(formData.get('finance_admin_name') ?? '').trim();
  if (fee) await query("INSERT INTO settings (key, value) VALUES ('monthly_fee', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [fee]);
  if (due) await query("INSERT INTO settings (key, value) VALUES ('fee_due', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [due]);
  if (finance) await query("INSERT INTO settings (key, value) VALUES ('finance_admin_name', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [finance]);
  revalidatePath('/admin');
  revalidatePath('/manual');
}

export async function updateAdminPhoneAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const adminId = Number(formData.get('admin_id'));
  const phone = String(formData.get('phone') ?? '').replace(/\D/g, '');
  if (!adminId || !phone) return;
  await query('UPDATE admins SET phone = $1 WHERE id = $2', [phone, adminId]);
  await query('UPDATE users SET phone = $1 WHERE admin_id = $2', [phone, adminId]);
  revalidatePath('/admin');
}

export async function addAdminAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const name = String(formData.get('name') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').replace(/\D/g, '');
  const role = String(formData.get('role') ?? 'ADM').trim() || 'ADM';
  const isFinance = formData.get('is_finance') === 'on';
  if (!name || !phone) return;
  await query(
    'INSERT INTO admins (name, phone, role, is_finance) VALUES ($1, $2, $3, $4)',
    [name, phone, role, isFinance],
  );
  revalidatePath('/admin');
}

export async function removeAdminAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const adminId = Number(formData.get('admin_id'));
  await query('DELETE FROM admins WHERE id = $1 AND claimed_at IS NULL', [adminId]);
  revalidatePath('/admin');
}

export async function markNotificationsReadAction(): Promise<void> {
  await requireAdmin();
  await query('UPDATE admin_notifications SET is_read = TRUE WHERE is_read = FALSE');
  revalidatePath('/admin');
}

/* ------------------------- jogos, XP, MVP ------------------------- */

export async function createEventAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const title = String(formData.get('title') ?? '').trim();
  const date = String(formData.get('event_date') ?? '');
  const location = String(formData.get('location') ?? '').trim();
  if (!title || !date) return;
  await query(
    'INSERT INTO events (title, event_date, location, created_by) VALUES ($1, $2, $3, $4)',
    [title, date, location || null, admin.id],
  );
  revalidatePath('/jogos');
  revalidatePath('/admin');
}

export async function rsvpAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || user.status !== 'active') redirect('/');
  const eventId = Number(formData.get('event_id'));
  const going = formData.get('going') === '1';
  await query(
    `INSERT INTO rsvps (event_id, user_id, going) VALUES ($1, $2, $3)
     ON CONFLICT (event_id, user_id) DO UPDATE SET going = EXCLUDED.going`,
    [eventId, user.id, going],
  );
  revalidatePath('/jogos');
}

export async function voteMvpAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || user.status !== 'active') redirect('/');
  const eventId = Number(formData.get('event_id'));
  const votedId = Number(formData.get('voted_id'));
  if (!eventId || !votedId || votedId === user.id) return;
  await query(
    `INSERT INTO mvp_votes (event_id, voter_id, voted_id) VALUES ($1, $2, $3)
     ON CONFLICT (event_id, voter_id) DO UPDATE SET voted_id = EXCLUDED.voted_id`,
    [eventId, user.id, votedId],
  );
  revalidatePath('/jogos');
}

export async function grantXpAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = Number(formData.get('user_id'));
  const points = Number(formData.get('points'));
  const reason = String(formData.get('reason') ?? '').trim();
  if (!userId || !points || !reason) return;
  await query(
    'INSERT INTO xp_log (user_id, points, reason, created_by) VALUES ($1, $2, $3, $4)',
    [userId, points, reason, admin.id],
  );
  revalidatePath('/admin');
  revalidatePath('/ranking');
  revalidatePath('/painel');
}

/* ------------------------- armas e cronagem ------------------------- */

export async function addWeaponAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || user.status !== 'active') redirect('/');
  const name = String(formData.get('name') ?? '').trim();
  const brand = String(formData.get('brand') ?? '').trim();
  const model = String(formData.get('model') ?? '').trim();
  if (!name) return;
  const created = await query<{ id: number }>(
    'INSERT INTO weapons (user_id, name, brand, model) VALUES ($1, $2, $3, $4) RETURNING id',
    [user.id, name, brand || null, model || null],
  );
  await query(
    "INSERT INTO admin_notifications (type, message, related_id) VALUES ('arma', $1, $2)",
    [`${user.display_name} cadastrou a arma ${name} — aguardando cronagem.`, created.rows[0].id],
  );
  revalidatePath('/armas');
  revalidatePath('/painel');
}

export async function addChronoAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const weaponId = Number(formData.get('weapon_id'));
  const fps = Number(formData.get('fps'));
  const joules = Number(formData.get('joules'));
  const measuredAt = String(formData.get('measured_at') ?? '');
  if (!weaponId || !measuredAt) return;
  await query(
    'INSERT INTO chrono_measurements (weapon_id, fps, joules, measured_at, measured_by) VALUES ($1, $2, $3, $4, $5)',
    [weaponId, fps || null, joules || null, measuredAt, admin.display_name],
  );
  await query(
    "UPDATE admin_notifications SET is_read = TRUE WHERE type = 'arma' AND related_id = $1",
    [weaponId],
  );
  revalidatePath('/admin');
  revalidatePath('/armas');
}

export async function unclaimedAdminsCount(): Promise<number> {
  await ensureSeed();
  const list = await listUnclaimedAdmins();
  return list.length;
}
