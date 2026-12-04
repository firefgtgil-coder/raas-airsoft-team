import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import TrocarSenhaForm from '@/components/TrocarSenhaForm';

export const dynamic = 'force-dynamic';

export default async function TrocarSenhaPage() {
  const user = await getSessionUser();
  if (!user) redirect('/');
  return (
    <div className="container" style={{ maxWidth: 480 }}>
      <div className="card" style={{ marginTop: 40 }}>
        <h2>Trocar senha</h2>
        {user.must_change_password ? (
          <p className="muted">
            Você entrou com uma senha temporária. Crie a sua senha definitiva para continuar.
          </p>
        ) : (
          <p className="muted">Troque a sua senha quando quiser.</p>
        )}
        <TrocarSenhaForm mustChange={user.must_change_password} />
        <p className="small" style={{ marginTop: 14 }}>
          <a href={user.role === 'admin' ? '/admin' : '/painel'}>Voltar</a>
        </p>
      </div>
    </div>
  );
}
