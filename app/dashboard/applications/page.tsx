import { getServerSession } from '@/lib/auth-server';
import { ApplicationsPage } from '@/components/admin/applications/applications-page';

export default async function Page() {
  const session = await getServerSession();
  const canWrite = session?.user?.role === 'admin' || session?.user?.role === 'super_admin';
  return <ApplicationsPage canWrite={canWrite} />;
}
