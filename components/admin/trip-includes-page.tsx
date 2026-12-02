'use client';

import * as React from 'react';
import { ArrowDown, ArrowUp, CircleCheck, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { lucideByName } from '@/components/icon-picker';
import { PageHeader } from '@/components/hallmark/list';
import { RowActions } from './row-actions';
import { RecordList, RecordRow, useListAddress } from './record-list';
import { ActionDialog, Field, LoadingState, RequestError, StatusBadge, subscriberError, type ActionSpec } from './subscriber-ui';
import { useDashboardCopy } from './dashboard-text';
import { useDashboardLang } from '@/lib/dashboard-lang';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { tripIncludesApi, type TripInclude } from '@/lib/api/trip-includes';
import { moveInclude, TRIP_INCLUDE_ICONS } from '@/lib/trip-includes';
import { cn } from '@/lib/utils';

/** An icon the catalogue does not know draws as a plain check, the same as on the app and the website. */
function IncludeIcon({ name, size = 18 }: { name: string; size?: number }) {
  return React.createElement(lucideByName(name) ?? CircleCheck, { size });
}

/**
 * Library > Trip includes: what a trip can include (transport, a hotel, lunch). Listers tick
 * from this list and customers see it on the trip, in this order.
 */
export function TripIncludesPage({ canWrite }: { canWrite: boolean }) {
  return <React.Suspense fallback={<LoadingState />}><TripIncludesContent canWrite={canWrite} /></React.Suspense>;
}

function TripIncludesContent({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const { lang, pick } = useDashboardLang();
  const resource = useSubscriberResource(tripIncludesApi.list);
  // What the admin just did shows at once; the server's answer replaces it.
  const [local, setLocal] = React.useState<TripInclude[] | null>(null);
  const rows = React.useMemo(() => local ?? [...(resource.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [local, resource.data]);
  const [editing, setEditing] = React.useState<TripInclude | 'new' | null>(null);
  const [dragged, setDragged] = React.useState<string | null>(null);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const address = useListAddress('includes');
  const locked = !canWrite || busy || Boolean(resource.error);

  const write = async (next: TripInclude[], operation: () => Promise<unknown>) => {
    if (locked) return;
    setBusy(true); setError(''); setLocal(next);
    try {
      await operation();
      await resource.refetch();
      toast.success(copy('Saved. Live for listers and customers now.'));
    } catch (caught) {
      setError(subscriberError(caught, lang));
    } finally { setLocal(null); setBusy(false); }
  };

  const move = (source: string, target: string) => {
    const ids = moveInclude(rows.map((row) => row.id), source, target);
    if (ids.some((id, index) => id !== rows[index].id)) void write(ids.map((id) => rows.find((row) => row.id === id)!), () => tripIncludesApi.reorder(ids));
  };

  const confirmDelete = (row: TripInclude) => setAction({
    title: `${copy('Delete')} “${pick(row.nameAr, row.nameEn)}”?`,
    description: copy('This removes it from the list for good. If trips already use it, switch it off instead.'),
    destructive: true,
    submit: async () => { await tripIncludesApi.remove(row.id); toast.success(copy('Deleted.')); await resource.refetch(); },
  });

  return <div className="min-w-0 space-y-5" data-slot="trip-includes-page">
    <PageHeader title={copy('Trip includes')} sub={copy('What a trip can include, such as transport or lunch. Listers tick from this list, and customers see it on the trip.')}
      actions={<Button type="button" size="sm" disabled={!canWrite} onClick={() => setEditing('new')}><Plus aria-hidden="true" />{copy('Add include')}</Button>} />

    {error && <RequestError message={error} retry={() => { setError(''); void resource.refetch(); }} />}

    <Card>
      <CardHeader><CardTitle>{copy('The list')}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{copy('The order here is the order listers and customers see. Drag a row or use Move up and Move down. Changes are live at once.')}</p>
        {resource.error ? <RequestError message={copy('Could not load the trip includes.')} retry={() => { void resource.refetch(); }} /> : !resource.data ? <LoadingState /> : (
          <RecordList scope="includes" records={rows} address={{ ...address, limit: address.get('limit') ? address.limit : 50 }} empty="No includes yet. Add the first one, such as Transport." searchText={(row) => `${row.nameEn} ${row.nameAr} ${row.slug}`}
            filters={[{ key: 'status', label: 'Any status', options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }], value: (row) => row.active ? 'active' : 'inactive' }]}
            render={(visible) => <div>{visible.map((row) => {
              const position = rows.findIndex((entry) => entry.id === row.id);
              const name = pick(row.nameAr, row.nameEn);
              return <div key={row.id} data-slot="trip-include-row" draggable={!locked} onDragStart={() => setDragged(row.id)} onDragOver={(event) => { if (!locked) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (dragged && !locked) move(dragged, row.id); setDragged(null); }} onDragEnd={() => setDragged(null)}
                className={cn('min-h-14 border-b py-2 transition-opacity last:border-b-0', dragged === row.id && 'opacity-50')}>
                <RecordRow align="center" actions={<div className="flex items-center gap-3">
                  <Switch checked={row.active} disabled={locked} aria-label={`${copy('Listers can pick')}: ${name}`} title={copy(row.active ? 'Switch off: listers can no longer pick it' : 'Switch on: listers can pick it')}
                    onCheckedChange={(active) => { void write(rows.map((entry) => entry.id === row.id ? { ...entry, active } : entry), () => tripIncludesApi.update(row.id, { active })); }} />
                  {canWrite && <RowActions recordName={name} actions={[
                    { label: 'Edit include', icon: <Pencil />, disabled: locked, onClick: () => setEditing(row) },
                    { label: 'Move up', icon: <ArrowUp />, disabled: locked || position === 0, onClick: () => move(row.id, rows[position - 1].id) },
                    { label: 'Move down', icon: <ArrowDown />, disabled: locked || position === rows.length - 1, onClick: () => move(row.id, rows[position + 1].id) },
                    { label: 'Delete include', icon: <Trash2 />, destructive: true, disabled: locked, onClick: () => confirmDelete(row) },
                  ]} />}
                </div>}>
                  <div className="grid min-w-0 grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[auto_auto_minmax(0,1fr)_7rem_6rem]">
                    <span className={cn('shrink-0', locked ? 'cursor-default' : 'cursor-grab')}><GripVertical className="size-4 text-muted-foreground" aria-hidden="true" /></span>
                    <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg bg-muted', row.active ? 'text-foreground' : 'text-muted-foreground')} title={row.icon}><IncludeIcon name={row.icon} /></span>
                    <div className="min-w-0">
                      <p className="truncate text-start font-medium" title={name}><span dir="auto">{name}</span></p>
                      <p className="truncate text-start text-sm text-muted-foreground" title={pick(row.nameEn, row.nameAr)}><span dir="auto">{pick(row.nameEn, row.nameAr)}</span></p>
                    </div>
                    <p className="hidden text-end text-sm tabular-nums sm:block"><span className="text-muted-foreground">{copy('Trips')}: </span>{row.tripCount}</p>
                    <div className="flex justify-end"><StatusBadge status={row.active ? 'active' : 'inactive'} /></div>
                  </div>
                </RecordRow>
              </div>;
            })}</div>} />
        )}
      </CardContent>
    </Card>

    <Sheet open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
      <SheetContent side="right" className="w-full! gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-6 py-4 pe-12 rtl:ps-12 rtl:pe-6">
          <SheetTitle>{copy(editing === 'new' ? 'New include' : 'Edit include')}</SheetTitle>
          <SheetDescription>{copy('Its name in both languages and the icon shown beside it.')}</SheetDescription>
        </SheetHeader>
        {editing && <IncludeForm key={editing === 'new' ? 'new' : editing.id} include={editing === 'new' ? null : editing} canWrite={canWrite} onSaved={() => { void resource.refetch(); }} onClose={() => setEditing(null)} />}
      </SheetContent>
    </Sheet>
    <ActionDialog action={action} onClose={() => setAction(null)} />
  </div>;
}

function IncludeForm({ include, canWrite, onSaved, onClose }: { include: TripInclude | null; canWrite: boolean; onSaved: () => void; onClose: () => void }) {
  const copy = useDashboardCopy();
  const { lang } = useDashboardLang();
  const [nameEn, setNameEn] = React.useState(include?.nameEn ?? '');
  const [nameAr, setNameAr] = React.useState(include?.nameAr ?? '');
  const [icon, setIcon] = React.useState(include?.icon ?? 'circle-check');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const ready = Boolean(nameEn.trim() && nameAr.trim());
  // An icon saved from elsewhere stays choosable, so opening and saving never changes it.
  const icons = TRIP_INCLUDE_ICONS.some((entry) => entry.value === icon) ? TRIP_INCLUDE_ICONS : [{ value: icon, label: icon }, ...TRIP_INCLUDE_ICONS];

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite || busy || !ready) return;
    setBusy(true); setError('');
    try {
      const body = { nameEn: nameEn.trim(), nameAr: nameAr.trim(), icon };
      if (include) await tripIncludesApi.update(include.id, body);
      else await tripIncludesApi.create(body);
      toast.success(copy('Saved. Live for listers and customers now.'));
      onSaved();
      onClose();
    } catch (caught) {
      setError(subscriberError(caught, lang));
    } finally { setBusy(false); }
  };

  return <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
      <Field label={copy('English name')} required><Input value={nameEn} onChange={(event) => setNameEn(event.target.value)} disabled={!canWrite} dir="ltr" maxLength={60} /></Field>
      <Field label={copy('Arabic name')} required><Input value={nameAr} onChange={(event) => setNameAr(event.target.value)} disabled={!canWrite} dir="rtl" maxLength={60} /></Field>
      <div className="space-y-2">
        <p className="text-sm font-medium" id="trip-include-icon">{copy('Icon')}</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1.5" role="group" aria-labelledby="trip-include-icon">
          {icons.map((entry) => {
            const chosen = icon === entry.value;
            return <Button key={entry.value} type="button" size="icon" variant={chosen ? 'default' : 'outline'} aria-pressed={chosen} aria-label={copy(entry.label)} title={copy(entry.label)} disabled={!canWrite} onClick={() => setIcon(entry.value)} className="size-10"><IncludeIcon name={entry.value} /></Button>;
          })}
        </div>
      </div>
    </div>
    <div className="flex items-center justify-between gap-3 border-t bg-popover px-6 py-3">
      <p className="min-w-0 text-sm text-destructive" role={error ? 'alert' : undefined}>{error}</p>
      <div className="flex shrink-0 gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>{copy('Cancel')}</Button>
        <Button type="submit" disabled={!canWrite || busy || !ready}>{copy(include ? 'Save' : 'Add include')}</Button>
      </div>
    </div>
  </form>;
}
