import { TripIncludesPage } from '@/components/admin/trip-includes-page';
import { getServerSession } from '@/lib/auth-server';

/** Library > Trip includes: the catalogue of what a trip can include. */
export default async function TripIncludesRoute() {
  const session = await getServerSession();
  return <TripIncludesPage canWrite={session?.user?.role === 'admin' || session?.user?.role === 'super_admin'} />;
}
