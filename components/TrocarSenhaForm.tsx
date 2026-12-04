'use client';

import { useFormState } from 'react-dom';
import { changeOwnPasswordAction, type ActionState } from '@/lib/actions';

const emptyState: ActionState = { ok: true };

export default function TrocarSenhaForm({ mustChange }: { mustChange: boolean }) {
  const [state, dispatch] = useFormState(changeOwnPasswordAction, emptyState);
  return (
    <form action={dispatch}>
      {state.error && <div className="error">{state.error}</div>}
      {state.message && <div className="success">{state.message}</div>}
      {!mustChange && (
        <>
          <label htmlFor="current">Senha atual</label>
          <input id="current" name="current" type="password" autoComplete="current-password" required />
        </>
      )}
      <label htmlFor="password">Senha nova</label>
      <input id="password" name="password" type="password" autoComplete="new-password" required />
      <label htmlFor="password2">Repita a senha nova</label>
      <input id="password2" name="password2" type="password" autoComplete="new-password" required />
      <button className="btn" type="submit">Trocar senha</button>
    </form>
  );
}
