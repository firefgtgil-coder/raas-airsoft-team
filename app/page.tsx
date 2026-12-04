import { redirect } from 'next/navigation';
import Gate from '@/components/Gate';
import { getSessionUser } from '@/lib/auth';
import { ensureSeed, listUnclaimedAdmins } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export default async function Home() {
  await ensureSeed();
  const user = await getSessionUser();
  if (user) {
    if (user.must_change_password) redirect('/trocar-senha');
    redirect(user.role === 'admin' ? '/admin' : '/painel');
  }
  const unclaimed = await listUnclaimedAdmins();
  return (
    <Gate
      unclaimedAdmins={unclaimed.map((a) => ({ id: a.id, name: a.name }))}
    />
  );
}
