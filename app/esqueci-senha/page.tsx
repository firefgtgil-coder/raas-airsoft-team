'use client';

import { useFormState } from 'react-dom';
import { requestPasswordResetAction, type ActionState } from '@/lib/actions';

const emptyState: ActionState = { ok: true };

export default function EsqueciSenhaPage() {
  const [state, dispatch] = useFormState(requestPasswordResetAction, emptyState);
  return (
    <div className="container" style={{ maxWidth: 480 }}>
      <div className="card" style={{ marginTop: 40 }}>
        <h2>Esqueci minha senha</h2>
        <p className="muted">
          Informe o seu usuário. O pedido vai para os ADMs, que redefinem a sua senha no painel.
          Depois você entra com a senha temporária e cria a sua senha nova.
        </p>
        {state.error && <div className="error">{state.error}</div>}
        {state.message && <div className="success">{state.message}</div>}
        <form action={dispatch}>
          <label htmlFor="username">Usuário</label>
          <input id="username" name="username" autoComplete="username" placeholder="seu usuário" required />
          <button className="btn" type="submit">Pedir redefinição</button>
        </form>
        <p className="small" style={{ marginTop: 14 }}>
          <a href="/">Voltar para a entrada</a>
        </p>
      </div>
    </div>
  );
}
