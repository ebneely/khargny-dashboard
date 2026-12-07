import { DestinationsPage } from '@/components/admin/destinations-page';
import { getServerSession } from '@/lib/auth-server';

/** Library > Destinations: the famous places trips go to. */
export default async function DestinationsRoute() {
  const session = await getServerSession();
  return <DestinationsPage canWrite={session?.user?.role === 'admin' || session?.user?.role === 'super_admin'} />;
}
