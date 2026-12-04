'use client';

// W67 row 19: the account panel's "Coupons" group: this person's coupons (GET /admin/coupons?userId=)
// and the "Give a coupon" pill that opens the sheet. Viewers read only.
import * as React from 'react';
import { Gift } from 'lucide-react';
import { Button } from '@/components/hallmark/button';
import { ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Group, Row } from '@/components/hallmark/list';
import { couponsApi } from '@/lib/api/coupons';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { dashboardDateTime } from '@/lib/dashboard-date';
import { useSubscriberText } from '../subscriber-ui';
import { CouponStateChip, CouponValue, couponScopeText } from './coupon-bits';
import { GiveCouponSheet } from './give-coupon-sheet';

export function PersonCoupons({ userId, personName, canWrite }: { userId: string; personName: string; canWrite: boolean }) {
  const { text, lang, pick } = useSubscriberText();
  const [giving, setGiving] = React.useState(false);
  const load = React.useCallback(() => couponsApi.list({ userId, limit: 20 }), [userId]);
  const resource = useSubscriberResource(load);
  const rows = resource.data?.items ?? [];
  return <>
    <Group title={text('Coupons', 'الكوبونات')} action={canWrite && <Button size="sm" variant="primary" icon={<Gift aria-hidden />} onClick={() => setGiving(true)}>{text('Give a coupon', 'إدّي كوبون')}</Button>}>
      {resource.loading && !resource.data ? <Row><Skeleton lines={2} /></Row>
        : resource.error ? <Row><ErrorState message={text('Could not load the coupons.', 'مقدرناش نحمّل الكوبونات.')} retryLabel={text('Try again', 'حاول تاني')} onRetry={() => { void resource.refetch(); }} /></Row>
        : !rows.length ? <Row><span className="hm-meta">{canWrite ? text('No coupons yet. “Give a coupon” sends one with a notification.', 'مفيش كوبونات لسه. «إدّي كوبون» بيبعت واحد مع إشعار.') : text('No coupons yet.', 'مفيش كوبونات لسه.')}</span></Row>
        : rows.map((coupon) => <Row key={coupon.id} label={<CouponStateChip state={coupon.state} />}>
          <span className="block truncate font-medium" dir="auto">{lang === 'ar' ? coupon.titleAr : coupon.titleEn}</span>
          <span className="hm-meta block truncate"><CouponValue coupon={coupon} /> · <bdi>{couponScopeText(coupon, text, pick)}</bdi> · {text('until', 'لحد')} {dashboardDateTime(coupon.validUntil, lang)}</span>
        </Row>)}
    </Group>
    {canWrite && <GiveCouponSheet userId={userId} personName={personName} open={giving} onClose={() => setGiving(false)} onGiven={() => { void resource.refetch(); }} />}
  </>;
}
