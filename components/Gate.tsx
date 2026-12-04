'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormState } from 'react-dom';
import {
  claimAdminAction,
  loginAction,
  registerOperatorAction,
  type ActionState,
} from '@/lib/actions';

type AdminPick = { id: number; name: string };

const emptyState: ActionState = { ok: true };

function Field({ label, name, type = 'text', autoComplete, placeholder }: {
  label: string; name: string; type?: string; autoComplete?: string; placeholder?: string;
}) {
  return (
    <>
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} autoComplete={autoComplete} placeholder={placeholder} required />
    </>
  );
}

function LightningCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let bolts: Array<{ pts: Array<[number, number]>; life: number }> = [];
    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);
    const spawn = () => {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return;
      const x = Math.random() * w;
      const pts: Array<[number, number]> = [[x, 0]];
      let cx = x;
      let cy = 0;
      while (cy < h * (0.55 + Math.random() * 0.4)) {
        cx += (Math.random() - 0.5) * 60;
        cy += 20 + Math.random() * 40;
        pts.push([cx, cy]);
      }
      bolts.push({ pts, life: 1 });
    };
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (Math.random() < 0.02) spawn();
      if (Math.random() < 0.006) spawn();
      bolts = bolts.filter((b) => b.life > 0);
      for (const b of bolts) {
        b.life -= 0.06;
        ctx.beginPath();
        b.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.strokeStyle = `rgba(190, 210, 255, ${Math.max(0, b.life)})`;
        ctx.lineWidth = 2;
        ctx.shadowColor = '#9db8ff';
        ctx.shadowBlur = 12;
        ctx.stroke();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);
  return <canvas ref={ref} className="lightning" aria-hidden="true" />;
}

export default function Gate({ unclaimedAdmins }: { unclaimedAdmins: AdminPick[] }) {
  const [tab, setTab] = useState<'entrar' | 'cadastrar'>('entrar');
  const [loginState, loginDispatch] = useFormState(loginAction, emptyState);
  const [regState, regDispatch] = useFormState(registerOperatorAction, emptyState);
  const [claimState, claimDispatch] = useFormState(claimAdminAction, emptyState);
  const [pickedAdmin, setPickedAdmin] = useState<number | null>(null);

  return (
    <div className="gate">
      <LightningCanvas />
      <div className="gate-content">
        <div className="coin-scene" aria-hidden="true">
          <div className="coin">
            <div className="face front"><img src="/logo.png" alt="" /></div>
            <div className="face back"><img src="/logo.png" alt="" /></div>
          </div>
        </div>
        <h1 className="gate-title">RAAS AIRSOFT TEAM</h1>
        <p className="gate-sub">Manual de boas-vindas · Carteirinha · Jogos · Ranking · Armas</p>

        <div className="gate-box">
          <div className="tabs">
            <button type="button" className={tab === 'entrar' ? 'active' : ''} onClick={() => setTab('entrar')}>Entrar</button>
            <button type="button" className={tab === 'cadastrar' ? 'active' : ''} onClick={() => setTab('cadastrar')}>Cadastrar</button>
          </div>

          {tab === 'entrar' && (
            <form action={loginDispatch}>
              {loginState.error && <div className="error">{loginState.error}</div>}
              <Field label="Usuário" name="username" autoComplete="username" placeholder="seu usuário" />
              <Field label="Senha" name="password" type="password" autoComplete="current-password" placeholder="sua senha" />
              <button className="btn" type="submit" style={{ width: '100%' }}>Entrar</button>
              <p className="small" style={{ marginTop: 12 }}>
                <a href="/esqueci-senha">Esqueci minha senha</a>
              </p>
            </form>
          )}

          {tab === 'cadastrar' && (
            <form action={regDispatch}>
              {regState.error && <div className="error">{regState.error}</div>}
              <p className="small muted">
                O cadastro nasce pendente e só vira membro depois que um ADM aprovar.
              </p>
              <Field label="Nome completo" name="display_name" autoComplete="name" placeholder="Seu nome" />
              <Field label="Telefone / WhatsApp" name="phone" autoComplete="tel" placeholder="(12) 99999-9999" />
              <Field label="Usuário (para entrar depois)" name="username" autoComplete="username" placeholder="ex.: joao.silva" />
              <Field label="Senha" name="password" type="password" autoComplete="new-password" placeholder="mínimo 6 caracteres" />
              <Field label="Repita a senha" name="password2" type="password" autoComplete="new-password" placeholder="repita a senha" />
              <button className="btn" type="submit" style={{ width: '100%' }}>Cadastrar e aguardar aprovação</button>
            </form>
          )}

          {unclaimedAdmins.length > 0 && (
            <div style={{ marginTop: 22, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
              <strong>Primeiro acesso — ADMs</strong>
              <p className="small muted">
                Somente os 7 ADMs pré-cadastrados. Escolha o seu nome, crie usuário e senha e entre direto.
                Quando os 7 entrarem, esta seção some.
              </p>
              <div className="admin-pick">
                {unclaimedAdmins.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={pickedAdmin === a.id ? 'active' : ''}
                    onClick={() => setPickedAdmin(a.id)}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
              {pickedAdmin !== null && (
                <form action={claimDispatch}>
                  <input type="hidden" name="admin_id" value={pickedAdmin} />
                  {claimState.error && <div className="error">{claimState.error}</div>}
                  <Field label="Crie um usuário" name="username" autoComplete="username" placeholder="ex.: gilberto" />
                  <Field label="Crie uma senha" name="password" type="password" autoComplete="new-password" placeholder="mínimo 6 caracteres" />
                  <Field label="Repita a senha" name="password2" type="password" autoComplete="new-password" placeholder="repita a senha" />
                  <button className="btn" type="submit" style={{ width: '100%' }}>Criar minha senha e entrar</button>
                </form>
              )}
            </div>
          )}
        </div>

        <details className="install-help">
          <summary>Instale o site como aplicativo no celular</summary>
          <p>
            <strong>Android:</strong> abra no Chrome, toque nos três pontos e em &ldquo;Instalar app&rdquo;.
          </p>
          <p>
            <strong>iPhone:</strong> abra no Safari, toque em Compartilhar e em &ldquo;Adicionar à Tela de Início&rdquo;.
            No iPhone não existe APK — a instalação é pela Tela de Início mesmo.
          </p>
        </details>
      </div>
    </div>
  );
}
