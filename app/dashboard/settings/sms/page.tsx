import { SmsSettingsPage } from '@/components/admin/sms-settings-page';
import { getServerSession } from '@/lib/auth-server';

export default async function Page() {
  // The backend's RolesGuard is the lock (PUT and the test SMS are super_admin only); this only decides what the screen offers.
  const session = await getServerSession();
  return <SmsSettingsPage canWrite={session?.user?.role === 'super_admin'} />;
}
