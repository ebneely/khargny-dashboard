'use client';

import * as React from 'react';
import { ExternalLink, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { PageHeader } from '@/components/hallmark/list';
import { RowActions } from './row-actions';
import { RecordList, RecordRow, useListAddress } from './record-list';
import { ActionDialog, Field, LoadingState, RequestError, StatusBadge, SubscriberSelect, subscriberError, type ActionSpec } from './subscriber-ui';
import { useDashboardCopy } from './dashboard-text';
import { useDashboardLang } from '@/lib/dashboard-lang';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { useAdminCities } from '@/lib/api/hooks/use-admin-cities';
import { destinationsApi, type Destination, type DestinationInput } from '@/lib/api/destinations';
import { cn } from '@/lib/utils';

const coordinates = (row: Destination) => `${Number(row.lat).toFixed(5)}, ${Number(row.lng).toFixed(5)}`;

/**
 * Library > Destinations: the famous places trips go to. Trip managers pick a trip's
 * destination from this list, and Open in Maps goes to its pin.
 */
export function DestinationsPage({ canWrite }: { canWrite: boolean }) {
  return <React.Suspense fallback={<LoadingState />}><DestinationsContent canWrite={canWrite} /></React.Suspense>;
}

function DestinationsContent({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const { lang, pick } = useDashboardLang();
  const resource = useSubscriberResource(destinationsApi.list);
  // What the admin just did shows at once; the server's answer replaces it.
  const [local, setLocal] = React.useState<Destination[] | null>(null);
  const rows = React.useMemo(() => local ?? [...(resource.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [local, resource.data]);
  const [editing, setEditing] = React.useState<Destination | 'new' | null>(null);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const address = useListAddress('destinations');
  const locked = !canWrite || busy || Boolean(resource.error);

  const setActive = async (row: Destination, active: boolean) => {
    if (locked) return;
    setBusy(true); setError(''); setLocal(rows.map((entry) => entry.id === row.id ? { ...entry, active } : entry));
    try {
      await destinationsApi.update(row.id, { active });
      await resource.refetch();
      toast.success(copy('Saved. Trip managers see it now.'));
    } catch (caught) {
      setError(subscriberError(caught, lang));
    } finally { setLocal(null); setBusy(false); }
  };

  const confirmDelete = (row: Destination) => setAction({
    title: `${copy('Delete')} “${pick(row.nameAr, row.nameEn)}”?`,
    description: copy('This removes it from the list for good.'),
    destructive: true,
    // a refused delete (now in use) refreshes the counts too
    submit: async () => { try { await destinationsApi.remove(row.id); toast.success(copy('Deleted.')); } finally { await resource.refetch(); } },
  });

  return <div className="min-w-0 space-y-5" data-slot="destinations-page">
    <PageHeader title={copy('Destinations')} sub={copy("Famous places trips go to. Trip managers pick the trip's destination from this list, and Open in Maps goes to its exact spot.")}
      actions={canWrite ? <Button type="button" size="sm" onClick={() => setEditing('new')}><Plus aria-hidden="true" />{copy('Add destination')}</Button> : undefined} />

    {error && <RequestError message={error} retry={() => { setError(''); void resource.refetch(); }} />}

    <Card>
      <CardHeader><CardTitle>{copy('The list')}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{copy('Changes are live at once.')}</p>
        {resource.error ? <RequestError message={copy('Could not load the destinations.')} retry={() => { void resource.refetch(); }} /> : !resource.data ? <LoadingState /> : (
          <RecordList scope="destinations" records={rows} address={{ ...address, limit: address.get('limit') ? address.limit : 50 }} empty="No destinations yet. Add the first one, such as Ras Shitan." searchText={(row) => `${row.nameEn} ${row.nameAr} ${row.slug}`}
            filters={[{ key: 'status', label: 'Any status', options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }], value: (row) => row.active ? 'active' : 'inactive' }]}
            render={(visible) => <div>{visible.map((row) => {
              const name = pick(row.nameAr, row.nameEn);
              return <div key={row.id} data-slot="destination-row" className="min-h-14 border-b py-2 last:border-b-0">
                <RecordRow align="center" actions={<div className="flex items-center gap-3">
                  {canWrite && <Switch checked={row.active} disabled={locked} aria-label={`${copy('Trip managers can pick')}: ${name}`} title={copy(row.active ? 'Switch off: trip managers can no longer pick it' : 'Switch on: trip managers can pick it')}
                    onCheckedChange={(active) => { void setActive(row, active); }} />}
                  <RowActions recordName={name} actions={[
                    { label: 'Open in Google Maps', icon: <ExternalLink />, external: true, href: `https://www.google.com/maps/search/?api=1&query=${row.lat},${row.lng}` },
                    ...(canWrite ? [{ label: 'Edit destination', icon: <Pencil />, disabled: locked, onClick: () => setEditing(row) }] : []),
                    ...(canWrite && row.tripCount === 0 ? [{ label: 'Delete destination', icon: <Trash2 />, destructive: true, disabled: locked, onClick: () => confirmDelete(row) }] : []),
                  ]} />
                </div>}>
                  <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_12rem_6rem_6rem]">
                    <span className={cn('grid size-10 shrink-0 place-items-center rounded-lg bg-muted', row.active ? 'text-foreground' : 'text-muted-foreground')}><MapPin size={18} aria-hidden="true" /></span>
                    <div className="min-w-0">
                      <p className="truncate text-start font-medium" title={name}><span dir="auto">{name}</span></p>
                      <p className="truncate text-start text-sm text-muted-foreground" title={pick(row.nameEn, row.nameAr)}><span dir="auto">{pick(row.nameEn, row.nameAr)}</span></p>
                      <p className="text-start text-sm text-muted-foreground tabular-nums sm:hidden">{copy('Trips')}: {row.tripCount} · <bdi dir="ltr">{coordinates(row)}</bdi></p>
                    </div>
                    <p className="hidden text-end text-sm tabular-nums sm:block"><bdi dir="ltr">{coordinates(row)}</bdi></p>
                    <p className="hidden text-end text-sm tabular-nums sm:block"><span className="text-muted-foreground">{copy('Trips')}: </span>{row.tripCount}</p>
                    <div className="hidden justify-end sm:flex"><StatusBadge status={row.active ? 'active' : 'inactive'} /></div>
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
          <SheetTitle>{copy(editing === 'new' ? 'New destination' : 'Edit destination')}</SheetTitle>
          <SheetDescription>{copy('Its name in both languages and its pin on Google Maps.')}</SheetDescription>
        </SheetHeader>
        {editing && <DestinationForm key={editing === 'new' ? 'new' : editing.id} destination={editing === 'new' ? null : editing} canWrite={canWrite} onSaved={() => { void resource.refetch(); }} onClose={() => setEditing(null)} />}
      </SheetContent>
    </Sheet>
    <ActionDialog action={action} onClose={() => setAction(null)} />
  </div>;
}

function DestinationForm({ destination, canWrite, onSaved, onClose }: { destination: Destination | null; canWrite: boolean; onSaved: () => void; onClose: () => void }) {
  const copy = useDashboardCopy();
  const { lang, pick } = useDashboardLang();
  const cities = useAdminCities({}, true);
  const [nameEn, setNameEn] = React.useState(destination?.nameEn ?? '');
  const [nameAr, setNameAr] = React.useState(destination?.nameAr ?? '');
  const [mapsUrl, setMapsUrl] = React.useState(destination?.mapsUrl ?? '');
  const [byHand, setByHand] = React.useState(false);
  // Never prefilled: saved numbers sent back would override a newly pasted link.
  const [lat, setLat] = React.useState('');
  const [lng, setLng] = React.useState('');
  const [cityId, setCityId] = React.useState(destination?.cityId ?? '');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const ready = Boolean(nameEn.trim() && nameAr.trim() && (destination || mapsUrl.trim()));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite || busy || !ready) return;
    setBusy(true); setError('');
    try {
      const body: DestinationInput = { nameEn: nameEn.trim(), nameAr: nameAr.trim() };
      // Only a changed link is sent, so renaming never moves a pin that was set by hand.
      if (mapsUrl.trim() && mapsUrl.trim() !== destination?.mapsUrl) body.mapsUrl = mapsUrl.trim();
      if (byHand && lat && lng) { body.lat = Number(lat); body.lng = Number(lng); }
      if (cityId !== (destination?.cityId ?? '')) body.cityId = cityId || null;
      if (destination) await destinationsApi.update(destination.id, body);
      else await destinationsApi.create(body);
      toast.success(copy('Saved. Trip managers see it now.'));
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
      <Field label={pick('لينك جوجل ماب', 'Google Maps link')} required={!destination}><Input type="url" value={mapsUrl} onChange={(event) => setMapsUrl(event.target.value)} disabled={!canWrite} dir="ltr" placeholder="https://maps.app.goo.gl/…" /></Field>
      <div className="flex items-center gap-3">
        <Switch id="destination-by-hand" checked={byHand} disabled={!canWrite} onCheckedChange={setByHand} />
        <label htmlFor="destination-by-hand" className="text-sm font-medium">{copy('Enter coordinates by hand')}</label>
      </div>
      {byHand && <div className="space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label={copy('Latitude')}><Input type="number" step="any" min={-90} max={90} required={Boolean(lng)} value={lat} onChange={(event) => setLat(event.target.value)} disabled={!canWrite} dir="ltr" /></Field>
          <Field label={copy('Longitude')}><Input type="number" step="any" min={-180} max={180} required={Boolean(lat)} value={lng} onChange={(event) => setLng(event.target.value)} disabled={!canWrite} dir="ltr" /></Field>
        </div>
        <p className="text-sm text-muted-foreground">{copy('Leave both empty to read them from the link.')}</p>
      </div>}
      {cities.data && <Field label={copy('City')} optional>
        <SubscriberSelect value={cityId || 'none'} disabled={!canWrite} onValueChange={(value) => setCityId(value === 'none' ? '' : value)}
          options={[{ value: 'none', label: copy('No city') }, ...cities.data.items.map((city) => ({ value: city.id, label: pick(city.name, city.nameEn ?? city.name) }))]} />
      </Field>}
    </div>
    <div className="flex items-center justify-between gap-3 border-t bg-popover px-6 py-3">
      <p className="min-w-0 text-sm text-destructive" role={error ? 'alert' : undefined}>{error}</p>
      <div className="flex shrink-0 gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>{copy('Cancel')}</Button>
        <Button type="submit" disabled={!canWrite || busy || !ready}>{copy(destination ? 'Save' : 'Add destination')}</Button>
      </div>
    </div>
  </form>;
}
