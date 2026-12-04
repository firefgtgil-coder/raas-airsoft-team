import Link from 'next/link';
import type { UserRow } from '@/lib/auth';
import { logoutAction } from '@/lib/actions';

const LINKS = [
  { href: '/manual', label: 'Manual' },
  { href: '/carteirinha', label: 'Carteirinha' },
  { href: '/jogos', label: 'Jogos' },
  { href: '/ranking', label: 'Ranking' },
  { href: '/armas', label: 'Armas' },
  { href: '/painel', label: 'Meu painel' },
];

export default function Nav({ user, active }: { user: UserRow; active: string }) {
  return (
    <header className="topbar">
      <Link href={user.role === 'admin' ? '/admin' : '/painel'} style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'inherit' }}>
        <img className="logo" src="/logo.png" alt="RAAS" />
        <span className="brand">RAAS</span>
      </Link>
      <nav>
        {user.role === 'admin' && (
          <Link href="/admin" className={active === '/admin' ? 'active' : ''}>Painel ADM</Link>
        )}
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={active === l.href ? 'active' : ''}>
            {l.label}
          </Link>
        ))}
        <form action={logoutAction} style={{ display: 'inline' }}>
          <button type="submit" className="btn btn-ghost btn-small" style={{ marginLeft: 6 }}>
            Sair ({user.display_name})
          </button>
        </form>
      </nav>
    </header>
  );
}
