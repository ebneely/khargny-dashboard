import { getServerSession } from '@/lib/auth-server';
import { AccountsPage } from '@/components/admin/accounts/accounts-page';

export default async function Page() {
  const session = await getServerSession();
  const canWrite = session?.user?.role === 'admin' || session?.user?.role === 'super_admin';
  return <AccountsPage canWrite={canWrite} />;
}
