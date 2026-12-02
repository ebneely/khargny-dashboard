'use client';

import { PageActions, type PageAction } from './page-actions';
import { DashboardText } from '@/components/admin/dashboard-text';
import { PageHeader } from '@/components/hallmark/list';

export function AdsPageHeader({ title, description, actions, form = false }: { title: string; description: string; actions?: PageAction[]; form?: boolean }) {
  return <PageHeader title={<DashboardText>{title}</DashboardText>} sub={<DashboardText>{description}</DashboardText>} actions={actions && <PageActions actions={actions} form={form} />} />;
}
