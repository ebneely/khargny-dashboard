'use client';

import * as React from 'react';
import { SubscriberPlans } from './subscriber-plans';
import { SubscriberRenewalContact } from './subscriber-renewal-contact';
import { useDashboardCopy } from './dashboard-text';
import { PageHeader } from '@/components/hallmark/list';

/** Money > Plans and prices: the plans owners buy and the renewal contact (was Subscribers > Settings). */
export function MoneyPlansPage({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  // One save bar at a time: the form edited last owns it.
  const [form, setForm] = React.useState<'contact' | 'plans'>('plans');
  return <div className="space-y-6">
    <PageHeader className="mb-0" title={copy('Plans and prices')} sub={copy('What owners can buy, and who they contact to renew.')} />
    <SubscriberPlans canWrite={canWrite} active={form === 'plans'} onEdit={() => setForm('plans')} />
    <SubscriberRenewalContact canWrite={canWrite} active={form === 'contact'} onEdit={() => setForm('contact')} />
  </div>;
}
