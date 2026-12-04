import { CouponsPage } from '@/components/admin/coupons/coupons-page';
import { getServerSession } from '@/lib/auth-server';

export default async function CouponsRoute() {
  const session = await getServerSession();
  return <CouponsPage canWrite={session?.user?.role === 'admin' || session?.user?.role === 'super_admin'} />;
}
