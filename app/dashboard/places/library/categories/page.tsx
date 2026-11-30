'use client';

import { LiveBadge } from '@/components/admin/live-badge';
import { useListAddress } from '@/components/admin/record-list';
import { PageActions } from '@/components/admin/page-actions';

import { useDashboardReadOnly } from '@/components/auth/read-only-gate';
import { RowActions } from '@/components/admin/row-actions';
import { FilterBar, FilterSearch } from '@/components/admin/filter-bar';
import { RecordCell } from '@/components/admin/record-cell';
import { Pager } from '@/components/admin/pager';
import { DashboardText, useDashboardCopy } from '@/components/admin/dashboard-text';
import { useState, useMemo } from 'react';
import Link from '@/components/lang-link';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table';
import { useAdminCategories } from '@/lib/api/hooks/use-admin-categories';
import { StatusBadge } from '@/components/admin/subscriber-ui';
import { CategoryDeleteDialog } from '@/components/admin/category-delete-dialog';
import { IconPreview } from '@/components/icon-picker';

const PAGE_SIZE = 20;

export default function CategoriesPage() {
  const controlCopy = useDashboardCopy();
  const readOnly = useDashboardReadOnly();
  const address = useListAddress('categories');
  const search = address.get('q', '');
  const setSearch = (value: string) => address.change('q', value);
  const page = Math.floor(address.skip / PAGE_SIZE);
  const setPage = (next: number | ((current: number) => number)) => address.change('skip', String(Math.max(0, typeof next === 'function' ? next(page) : next) * PAGE_SIZE));
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);

  const skip = page * PAGE_SIZE;
  const { data, isLoading, isError, refetch } = useAdminCategories();

  const items = useMemo(() => data ?? [], [data]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    if (!q) return items;
    return items.filter(
      (c) =>
        c.nameAr.toLowerCase().includes(q) ||
        (c.nameEn && c.nameEn.toLowerCase().includes(q)) ||
        c.slug.toLowerCase().includes(q),
    );
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice(skip, skip + PAGE_SIZE);

  return (
    <div>
      <nav aria-label={controlCopy("Breadcrumb")} className="text-sm text-muted-foreground mb-2">
        <Link href="/dashboard" className="hover:text-foreground"><DashboardText>Dashboard</DashboardText></Link>
        <span className="mx-2">/</span>
        <span className="text-foreground"><DashboardText>Activities</DashboardText></span>
      </nav>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold text-foreground"><DashboardText>Activities</DashboardText></h1>
        <PageActions actions={[{ label: 'Add Activity', href: '/dashboard/places/library/categories/new', icon: <Plus className="size-4" aria-hidden="true" />, traceId: 'category-list-add' }]} />
      </div>

      <Card>
        <CardHeader><FilterBar filters={0}><FilterSearch label="Search activities..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} /></FilterBar></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 bg-muted animate-pulse rounded" />
              ))}
            </div>
          ) : isError ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground mb-3" role="alert"><DashboardText>Failed to load activities</DashboardText></p>
              <Button variant="outline" onClick={() => refetch()}><DashboardText>Retry</DashboardText></Button>
            </div>
          ) : paged.length > 0 ? (
            <>
              <Table layout="list">
                <TableHeader>
                  <TableRow>
                    <TableHead><DashboardText>Name</DashboardText></TableHead>
                    <TableHead><DashboardText>Slug</DashboardText></TableHead>
                    <TableHead><DashboardText>Icon</DashboardText></TableHead>
                    <TableHead column="status"><DashboardText>Status</DashboardText></TableHead>
                    <TableHead className="text-end"><DashboardText>Public</DashboardText></TableHead>
                    <TableHead column="actions" className="text-end"><DashboardText>Actions</DashboardText></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paged.map((cat) => (
                    <TableRow key={cat.id}>
                      <TableCell>
                        <Link
                          href={`/dashboard/places/library/categories/${cat.id}/edit`}
                          className="hover:text-primary font-medium"
                          data-trace-id={`category-list-name-${cat.id}`}
                        >
                          <RecordCell icon="category" nameAr={cat.nameAr} nameEn={cat.nameEn} />
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{cat.slug}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {cat.icon ? <span className="inline-flex items-center gap-2"><IconPreview name={cat.icon} size={16} /><span className="text-xs">{cat.icon}</span></span> : '—'}
                      </TableCell>
                      <TableCell column="status"><StatusBadge status={cat.status} />
                      </TableCell>
                      <TableCell className="text-end"><LiveBadge live={cat.live} /></TableCell>
                      <TableCell column="actions" className="text-end"><RowActions recordName={cat.nameAr} actions={[
                        { label: readOnly ? 'View' : 'Edit', icon: <Pencil aria-hidden="true" />, href: `/dashboard/places/library/categories/${cat.id}/edit`, traceId: `category-list-edit-${cat.id}` },
                        ...(!readOnly ? [{ label: 'Delete', icon: <Trash2 aria-hidden="true" />, destructive: true, onClick: () => setPendingDelete({ id: cat.id, name: cat.nameAr }), traceId: `category-list-delete-${cat.id}` }] : []),
                      ]} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <Pager skip={page * PAGE_SIZE} pageSize={PAGE_SIZE} total={filtered.length} count={paged.length} onPrevious={() => setPage((current) => Math.max(0, current - 1))} onNext={() => setPage((current) => current + 1)} nextDisabled={page >= totalPages - 1} />
            </>
          ) : (
            <div className="text-center py-8">
              <p className="text-muted-foreground">
                {search ? 'No activities match your search.' : 'No activities found.'}
              </p>
              {!search && (
                <Link href="/dashboard/places/library/categories/new" className="inline-block mt-3">
                  <Button variant="outline" className="gap-2">
                    <Plus className="w-4 h-4" /> <DashboardText>Add your first activity</DashboardText>
                  </Button>
                </Link>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <CategoryDeleteDialog
        categoryId={pendingDelete?.id ?? null}
        categoryName={pendingDelete?.name ?? null}
        open={pendingDelete !== null}
        onOpenChange={(o) => { if (!o) setPendingDelete(null); }}
        onDeleted={async () => {
          setPendingDelete(null);
          await refetch();
        }}
      />
    </div>
  );
}
