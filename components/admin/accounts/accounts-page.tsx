'use client';

// Accounts: every 5argny user, what their devices did, and the two switches that show "trips" / "place" to them.
// Hallmark kit only. States: first load (skeleton), refresh (old rows stay), empty, no match, failed (retry), busy.
import * as React from 'react';
import { Search, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Switch } from '@/components/hallmark/controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Input, Field, TextArea } from '@/components/hallmark/fields';
import { Group, PageHeader, Row } from '@/components/hallmark/list';
import { Sheet } from '@/components/hallmark/sheet';
import { accountError, accountsApi, mergeAccountsList, type AccountDetail, type AccountRow, type OwnerWithoutSignIn } from '@/lib/api/accounts';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { dashboardDate, dashboardDateTime } from '@/lib/dashboard-date';
import { useSubscriberText } from '../subscriber-ui';
import { PersonCoupons } from '../coupons/person-coupons';

export function AccountsPage({ canWrite }: { canWrite: boolean }) {
  const { text, lang } = useSubscriberText();
  const [search, setSearch] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [openId, setOpenId] = React.useState<string | null>(null);
  React.useEffect(() => { const timer = window.setTimeout(() => setQuery(search), 300); return () => window.clearTimeout(timer); }, [search]);
  const load = React.useCallback(() => accountsApi.list(query), [query]);
  const resource = useSubscriberResource(load);
  const ownersLoad = React.useCallback(() => accountsApi.ownersWithoutSignIn(), []);
  const ownersResource = useSubscriberResource(ownersLoad);
  const [ownerOpen, setOwnerOpen] = React.useState<OwnerWithoutSignIn | null>(null);
  const { accounts: rows, total, owners } = mergeAccountsList(resource.data, ownersResource.data?.items ?? [], query);
  const loaded = !!resource.data && !!ownersResource.data;
  const refetchBoth = () => { void resource.refetch(); void ownersResource.refetch(); };
  return <div className="space-y-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <PageHeader title={text('Accounts', 'الحسابات')} sub={text('Everyone on 5argny: app accounts and place owners, their devices and what they do. You decide who sees the trips and place options.', 'كل الناس على خرجني: حسابات التطبيق وملاك الأماكن، أجهزتهم وبيعملوا إيه. إنت اللي بتقرر مين يشوف خيارات الرحلات والمكان.')} />
    <div className="relative min-w-48 sm:max-w-80">
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-tertiary" aria-hidden />
      <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text('Name, email or phone', 'الاسم أو الإيميل أو الهاتف')} aria-label={text('Search accounts', 'دوّر في الحسابات')} className="ps-9" />
    </div>
    {resource.error && <ErrorState message={text('Could not load the accounts.', 'مقدرناش نحمّل الحسابات.')} retryLabel={text('Try again', 'جرّب تاني')} onRetry={() => { void resource.refetch(); }} />}
    {ownersResource.error && !ownersResource.loading && <ErrorState message={text('Could not load the owners without sign-in.', 'مقدرناش نحمّل الملاك من غير تسجيل دخول.')} retryLabel={text('Try again', 'جرّب تاني')} onRetry={() => { void ownersResource.refetch(); }} />}
    {(resource.loading || ownersResource.loading) && !loaded && !resource.error && !ownersResource.error && <Skeleton lines={6} />}
    {loaded && !resource.error && !ownersResource.error && rows.length === 0 && owners.length === 0 && (query.trim()
      ? <EmptyState icon={<Users aria-hidden />} title={text('No account matches.', 'مفيش حساب مطابق.')} body={text('Try another name, email or phone.', 'جرّب اسم أو إيميل أو هاتف تاني.')} action={<Button variant="soft" size="sm" onClick={() => setSearch('')}>{text('Clear the search', 'امسح البحث')}</Button>} />
      : <EmptyState icon={<Users aria-hidden />} title={text('No accounts yet.', 'مفيش حسابات لسه.')} body={text('An account appears here when someone creates one.', 'الحساب بيظهر هنا أول ما حد يعمله.')} />)}
    {(rows.length > 0 || owners.length > 0) && <ul className="hm-grp" aria-label={text('Accounts', 'الحسابات')} aria-busy={resource.loading || ownersResource.loading || undefined}>
      {rows.map((row) => <li key={row.id} className="[&+li]:border-t [&+li]:border-line"><Item row={row} lang={lang} onOpen={() => setOpenId(row.id)} /></li>)}
      {owners.map((owner) => <li key={`owner-${owner.id}`} className="[&+li]:border-t [&+li]:border-line"><OwnerRow owner={owner} onOpen={() => setOwnerOpen(owner)} /></li>)}
    </ul>}
    {resource.data && total > rows.length && <p className="hm-meta">{text(`Showing ${rows.length} of ${total}. Search to narrow it down.`, `بيعرض ${rows.length} من ${total}. دوّر عشان تضيّق.`)}</p>}
    <AccountSheet id={openId} canWrite={canWrite} onClose={() => setOpenId(null)} onChanged={() => { void resource.refetch(); }} />
    <OwnerSheet owner={ownerOpen} canWrite={canWrite} onClose={() => setOwnerOpen(null)} onDeleted={() => { setOwnerOpen(null); refetchBoth(); }} />
  </div>;
}

function Item({ row, lang, onOpen }: { row: AccountRow; lang: 'en' | 'ar'; onOpen: () => void }) {
  const { text } = useSubscriberText();
  return <button type="button" onClick={onOpen} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-start transition-colors hover:bg-fill focus-visible:bg-fill">
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold"><bdi>{row.name}</bdi></span>
      <span className="hm-meta block truncate"><span dir="ltr">{row.email}</span> · <span dir="ltr" className="tabular-nums">{row.phone}</span></span>
    </span>
    <span className="hm-meta hidden shrink-0 sm:inline tabular-nums">{text(`${row.devices} devices · ${row.saved} saved`, `${row.devices} جهاز · ${row.saved} محفوظ`)}</span>
    <span className="hm-meta hidden shrink-0 md:inline">{row.lastSeenAt ? dashboardDate(row.lastSeenAt, lang) : '—'}</span>
    {row.canListTrips && <Chip tone="malachite">{text('Trips', 'رحلات')}</Chip>}
    {row.canListPlace && <Chip tone="malachite">{text('Place', 'مكان')}</Chip>}
    {row.tester && <Chip>{text('Tester', 'تجريبي')}</Chip>}
    {row.deletedAt ? <Chip>{text('Deleted', 'اتمسح')}</Chip> : row.bannedAt && <Chip tone="carnelian">{text('Banned', 'محظور')}</Chip>}
    <span className="sr-only">{text('Open', 'افتح')}</span>
  </button>;
}

function OwnerRow({ owner, onOpen }: { owner: OwnerWithoutSignIn; onOpen: () => void }) {
  const { text } = useSubscriberText();
  return <button type="button" onClick={onOpen} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-start transition-colors hover:bg-fill focus-visible:bg-fill">
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold"><bdi>{owner.name}</bdi></span>
      <span className="hm-meta block truncate">
        <span className="tabular-nums">{text(`${owner.placesCount} places`, `${owner.placesCount} أماكن`)}</span>
        {' · '}<span dir="ltr" className="tabular-nums">{owner.phone}</span>{owner.email && <> · <span dir="ltr">{owner.email}</span></>}
      </span>
    </span>
    <Chip tone="basalt">{text('No sign-in', 'من غير تسجيل دخول')}</Chip>
    <span className="sr-only">{text('Open', 'افتح')}</span>
  </button>;
}

function OwnerSheet({ owner, canWrite, onClose, onDeleted }: { owner: OwnerWithoutSignIn | null; canWrite: boolean; onClose: () => void; onDeleted: () => void }) {
  const { text, lang } = useSubscriberText();
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  return <Sheet open={!!owner} onOpenChange={(open) => { if (!open) { setDeleteOpen(false); onClose(); } }} kind="side" title={owner?.name ?? text('Owner', 'المالك')} description={text('No sign-in', 'من غير تسجيل دخول')}>
    {owner && <div className="flex flex-col gap-5 pb-2">
      <Group title={text('Profile', 'البيانات')}>
        <Row label={text('Name', 'الاسم')}><span dir="auto">{owner.name}</span></Row>
        <Row label={text('Phone', 'الهاتف')}><span dir="ltr" className="tabular-nums">{owner.phone}</span></Row>
        <Row label={text('Email', 'الإيميل')}>{owner.email ? <span dir="ltr">{owner.email}</span> : <span className="hm-meta">—</span>}</Row>
        <Row label={text('Places', 'الأماكن')}><span className="tabular-nums">{owner.placesCount}</span></Row>
      </Group>
      {canWrite && <Group title={text('Danger zone', 'منطقة الخطر')}>
        <Row>
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="hm-meta">{text('Removes their sign-in, phone and place links. Places stay.', 'بيمسح الدخول والرقم وربط الأماكن. الأماكن بتفضل.')}</span>
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>{text('Delete owner', 'امسح المالك')}</Button>
          </span>
        </Row>
      </Group>}
      {deleteOpen && <DeleteDialog name={owner.name} lang={lang} title={text('Delete owner', 'امسح المالك')}
        body={text(`Delete ${owner.name}? Their sign-in, phone and place links are removed. Places stay on 5argny.`, `تمسح ${owner.name}؟ هيتمسح الدخول والرقم وربط الأماكن. الأماكن هتفضل على خرجني.`)}
        onClose={() => setDeleteOpen(false)} onConfirm={async () => {
          await accountsApi.removeOwner(owner.id);
          toast.success(text('Deleted.', 'اتمسح.'));
          setDeleteOpen(false);
          onDeleted();
        }} />}
    </div>}
  </Sheet>;
}

function AccountSheet({ id, canWrite, onClose, onChanged }: { id: string | null; canWrite: boolean; onClose: () => void; onChanged: () => void }) {
  const { text } = useSubscriberText();
  const load = React.useCallback(() => id ? accountsApi.get(id) : Promise.resolve(null), [id]);
  const resource = useSubscriberResource(load);
  const account = resource.data;
  return <Sheet open={!!id} onOpenChange={(open) => { if (!open) onClose(); }} kind="side" title={account?.name ?? text('Account', 'الحساب')} description={account?.email}>
    {id && resource.loading && !account && <Skeleton lines={6} />}
    {id && resource.error && !account && <ErrorState onRetry={() => { void resource.refetch(); }} message={text('Could not load this account.', 'مقدرناش نحمّل الحساب ده.')} retryLabel={text('Try again', 'جرّب تاني')} />}
    {account && <Body key={account.id} account={account} canWrite={canWrite} refetch={async () => { await resource.refetch(); onChanged(); }} onDeleted={() => { onChanged(); onClose(); }} />}
  </Sheet>;
}

const AUDIT: Record<string, [string, string]> = {
  options: ['Options changed', 'تغيير الخيارات'], monetize_approve: ['Monetize request approved', 'الموافقة على طلب الكسب'], monetize_decline: ['Monetize request declined', 'رفض طلب الكسب'],
  edit: ['Details edited', 'تعديل البيانات'], ban: ['Banned', 'حظر'], unban: ['Unbanned', 'إلغاء الحظر'], account_deleted: ['Deleted', 'اتمسح'],
};

function Body({ account, canWrite, refetch, onDeleted }: { account: AccountDetail; canWrite: boolean; refetch: () => Promise<void>; onDeleted: () => void }) {
  const { text, lang } = useSubscriberText();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState({ name: account.name, email: account.email, phone: account.phone });
  const [saving, setSaving] = React.useState(false);
  const [editError, setEditError] = React.useState('');
  const stripPhone = (value: string) => value.replace(/[\s-]/g, '');
  const phoneValue = draft.phone.trim();
  // An emptied phone counts as unchanged (never sent); a real change strips spaces and dashes before comparing.
  const phoneChanged = stripPhone(phoneValue) !== '' && stripPhone(phoneValue) !== stripPhone(account.phone);
  const changes: { name?: string; email?: string; phone?: string } = {};
  if (draft.name.trim() !== account.name) changes.name = draft.name.trim();
  if (draft.email.trim().toLowerCase() !== account.email.trim().toLowerCase()) changes.email = draft.email.trim();
  if (phoneChanged) changes.phone = phoneValue;
  const hasChanges = Object.keys(changes).length > 0;
  const editValid = (changes.name === undefined || (changes.name.length >= 1 && changes.name.length <= 80))
    && (changes.email === undefined || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email))
    && (!phoneChanged || /^[0-9+\- ]{8,20}$/.test(phoneValue));
  const save = async () => {
    if (saving || !hasChanges || !editValid) return;
    setSaving(true); setEditError('');
    try { await accountsApi.edit(account.id, changes); toast.success(text('Saved.', 'اتحفظ.')); setEditing(false); await refetch(); }
    catch (caught) { setEditError(accountError(caught, lang)); }
    finally { setSaving(false); }
  };
  const startEdit = () => { setDraft({ name: account.name, email: account.email, phone: account.phone }); setEditError(''); setEditing(true); };
  const [banOpen, setBanOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [accessError, setAccessError] = React.useState('');
  const unban = async () => {
    if (busy) return;
    setBusy('unban'); setError(''); setAccessError('');
    try { await accountsApi.unban(account.id); toast.success(text('Unbanned.', 'اتلغى الحظر.')); await refetch(); }
    catch (caught) { setAccessError(accountError(caught, lang)); }
    finally { setBusy(null); }
  };
  const flip = async (key: 'canListTrips' | 'canListPlace' | 'tester', value: boolean) => {
    if (busy) return;
    setBusy(key); setError('');
    try { await accountsApi.setOptions(account.id, { [key]: value }); toast.success(text('Saved.', 'اتحفظ.')); await refetch(); }
    catch (caught) { setError(accountError(caught, lang)); }
    finally { setBusy(null); }
  };
  const a = account.activity;
  const city = a.lastArea ? (lang === 'ar' ? a.lastArea.cityAr ?? a.lastArea.cityEn : a.lastArea.cityEn ?? a.lastArea.cityAr) ?? a.lastArea.region : null;
  return <div className="flex flex-col gap-5 pb-2">
    <Group title={text('Profile', 'البيانات')} action={canWrite && !editing && !account.deletedAt ? <Button variant="soft" size="sm" onClick={startEdit}>{text('Edit', 'تعديل')}</Button> : undefined}>
      {editing ? <>
        <Row label={text('Name', 'الاسم')}><Input value={draft.name} maxLength={80} aria-label={text('Name', 'الاسم')} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Row>
        <Row label={text('Email', 'الإيميل')}><Input type="email" dir="ltr" value={draft.email} aria-label={text('Email', 'الإيميل')} onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></Row>
        <Row label={text('Phone', 'الهاتف')}>
          <span className="flex flex-col gap-1">
            <Input type="tel" dir="ltr" maxLength={20} className="tabular-nums" value={draft.phone} aria-label={text('Phone', 'الهاتف')} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
            {phoneChanged && <span className="hm-meta">{text('The person will need to confirm the new phone.', 'الشخص هيحتاج يأكد الرقم الجديد.')}</span>}
          </span>
        </Row>
        <Row>
          <span className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" disabled={!hasChanges || !editValid} pending={saving} onClick={() => { void save(); }}>{text('Save', 'احفظ')}</Button>
            <Button variant="quiet" size="sm" disabled={saving} onClick={() => setEditing(false)}>{text('Cancel', 'إلغاء')}</Button>
          </span>
        </Row>
        {editError && <Row><p role="alert" className="rounded-2xl bg-carnelian-b px-4 py-2 font-medium text-carnelian">{editError}</p></Row>}
      </> : <>
        <Row label={text('Name', 'الاسم')}><span dir="auto">{account.name}</span></Row>
        <Row label={text('Email', 'الإيميل')}><span dir="ltr">{account.email}</span></Row>
        <Row label={text('Phone', 'الهاتف')}><span dir="ltr" className="tabular-nums">{account.phone}</span></Row>
      </>}
      <Row label={text('Joined', 'انضم')}>{dashboardDateTime(account.createdAt, lang)}</Row>
      <Row label={text('Terms accepted', 'وافق على الشروط')}>{account.options.termsAcceptedAt ? `${dashboardDateTime(account.options.termsAcceptedAt, lang)} · ${account.options.termsVersion ?? ''}` : '—'}</Row>
    </Group>

    <section className="flex flex-col gap-3" aria-label={text('Options', 'الخيارات')}>
      <h3 className="px-3 text-[0.75rem] font-semibold text-hm-secondary">{text('What this account can open', 'اللي الحساب ده يقدر يفتحه')}</h3>
      <div className="flex flex-col gap-3 px-3">
        <Switch checked={account.options.canListTrips} disabled={!canWrite || !!busy} onChange={(v) => { void flip('canListTrips', v); }}
          label={text('Can list trips', 'يقدر يعرض رحلات')} hint={text('Opens the Trip Manager for this account.', 'بيفتح مدير الرحلات للحساب ده.')} />
        <Switch checked={account.options.canListPlace} disabled={!canWrite || !!busy} onChange={(v) => { void flip('canListPlace', v); }}
          label={text('Can list a place', 'يقدر يعرض مكان')} hint={text('Opens the Place Manager for this account.', 'بيفتح مدير المكان للحساب ده.')} />
        <Switch checked={!!account.options.tester} disabled={!canWrite || !!busy} onChange={(v) => { void flip('tester', v); }}
          label={text('Tester account', 'حساب تجريبي')} hint={text('Can chat on its own trips, to test both sides alone.', 'يقدر يكلّم نفسه على رحلاته، عشان يجرّب الطرفين لوحده.')} />
      </div>
      {!canWrite && <p className="hm-meta px-3">{text('You can read accounts but not change them.', 'تقدر تقرأ الحسابات من غير ما تعدّل.')}</p>}
      {error && <p role="alert" className="rounded-2xl bg-carnelian-b px-4 py-2 font-medium text-carnelian">{error}</p>}
    </section>

    <PersonCoupons userId={account.id} personName={account.name} canWrite={canWrite} />
    <Group title={text('Access', 'الوصول')} action={canWrite && !account.deletedAt ? (account.bannedAt
      ? <Button variant="soft" size="sm" disabled={!!busy} pending={busy === 'unban'} onClick={() => { void unban(); }}>{text('Unban', 'الغي الحظر')}</Button>
      : <Button variant="danger" size="sm" disabled={!!busy} onClick={() => setBanOpen(true)}>{text('Ban account', 'احظر الحساب')}</Button>) : undefined}>
      <Row label={text('Status', 'الحالة')}>
        {account.bannedAt
          ? <span className="font-medium">{text(`Banned since ${dashboardDate(account.bannedAt, lang)}`, `محظور من ${dashboardDate(account.bannedAt, lang)}`)}</span>
          : <span className="font-medium">{text('Active', 'نشط')}</span>}
      </Row>
      {account.deletedAt && <Row label={text('Deleted', 'اتمسح')}>{dashboardDate(account.deletedAt, lang)}</Row>}
      {account.banReason !== null && <Row label={text('Reason', 'السبب')}><span dir="auto">{account.banReason}</span></Row>}
      {accessError && <Row><p role="alert" className="rounded-2xl bg-carnelian-b px-4 py-2 font-medium text-carnelian">{accessError}</p></Row>}
    </Group>

    <Group title={text('What its devices did', 'أجهزته عملت إيه')}>
      <Row label={text('Saved places', 'أماكن محفوظة')}><span className="tabular-nums">{a.saved}</span></Row>
      <Row label={text('Likes', 'إعجابات')}><span className="tabular-nums">{text(`${a.placeLikes} places · ${a.tripLikes} trips`, `${a.placeLikes} مكان · ${a.tripLikes} رحلة`)}</span></Row>
      <Row label={text('Places viewed', 'أماكن اتشافت')}><span className="tabular-nums">{a.placesViewed}</span></Row>
      <Row label={text('Visits', 'زيارات')}><span className="tabular-nums">{text(`${a.sessions} visits · ${a.searches} with a search`, `${a.sessions} زيارة · ${a.searches} فيها بحث`)}</span></Row>
      <Row label={text('Last area', 'آخر منطقة')}>{city ? <span dir="auto">{city}{a.lastArea?.at ? ` · ${dashboardDate(a.lastArea.at, lang)}` : ''}</span> : <span className="hm-meta">{text('Not shared', 'مش متاح')}</span>}</Row>
    </Group>
    {a.recentSaved.length > 0 && <Group title={text('Saved lately', 'اتحفظ مؤخرًا')}>
      {a.recentSaved.map((place) => <Row key={place.placeId} label={dashboardDate(place.savedAt, lang)}><span dir="auto">{place.name}</span></Row>)}
    </Group>}

    <Group title={text('Devices', 'الأجهزة')}>
      {account.devices.length === 0 ? <Row><span className="hm-meta">{text('No device linked yet.', 'مفيش جهاز مربوط لسه.')}</span></Row>
        : account.devices.map((device) => <Row key={device.guestId} label={device.platform ?? '—'}><span className="hm-meta">{text('Last seen', 'آخر ظهور')} {dashboardDateTime(device.lastSeenAt, lang)}</span></Row>)}
    </Group>

    <Group title={text('History', 'السجل')}>
      {account.audit.length === 0 ? <Row><span className="hm-meta">{text('Nothing yet.', 'لسه مفيش حاجة.')}</span></Row>
        : account.audit.map((entry) => <Row key={entry.id} label={dashboardDateTime(entry.createdAt, lang)}>
          <span className="font-medium">{(AUDIT[entry.action] ?? [entry.action, entry.action])[lang === 'ar' ? 1 : 0]}</span>
          {entry.adminEmail && <span className="hm-meta ms-2" dir="ltr">{entry.adminEmail}</span>}</Row>)}
    </Group>

    {canWrite && !account.deletedAt && <Group title={text('Danger zone', 'منطقة الخطر')}>
      <Row>
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="hm-meta">{text('Removes everything they own. Cannot be undone.', 'بيمسح كل حاجة بتاعته. مفيش رجوع.')}</span>
          <Button variant="danger" size="sm" disabled={!!busy} onClick={() => setDeleteOpen(true)}>{text('Delete account', 'امسح الحساب')}</Button>
        </span>
      </Row>
    </Group>}

    {banOpen && <BanDialog name={account.name} lang={lang} onClose={() => setBanOpen(false)} onConfirm={async (reason) => {
      setBusy('ban');
      try {
        await accountsApi.ban(account.id, reason);
        toast.success(text('Banned.', 'اتحظر.'));
        setBanOpen(false);
        await refetch();
      } finally { setBusy(null); }
    }} />}
    {deleteOpen && <DeleteDialog name={account.name} lang={lang} title={text('Delete account', 'امسح الحساب')}
      body={text(`Delete ${account.name}? Everything they own goes: their sign-in, upcoming trips (bookers are told), bookings ahead, reviews, coupons and their place-manager login. This can't be undone.`, `تمسح ${account.name}؟ كل حاجة بتاعته هتتمسح: الدخول، الرحلات الجاية (الحاجزين هيتبلغوا)، الحجوزات الجاية، التقييمات، الكوبونات وحساب مدير المكان. مفيش رجوع.`)}
      onClose={() => setDeleteOpen(false)} onConfirm={async () => {
      await accountsApi.remove(account.id);
      toast.success(text('Deleted.', 'اتمسح.'));
      onDeleted();
    }} />}
  </div>;
}

function BanDialog({ name, lang, onClose, onConfirm }: { name: string; lang: 'en' | 'ar'; onClose: () => void; onConfirm: (reason: string) => Promise<void> }) {
  const { text } = useSubscriberText();
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const submit = async () => {
    if (busy || reason.trim().length === 0 || reason.length > 300) return;
    setBusy(true); setError('');
    try { await onConfirm(reason.trim()); }
    catch (caught) { setError(accountError(caught, lang)); setBusy(false); }
  };
  return <Sheet open onOpenChange={(open) => { if (!open && !busy) onClose(); }} kind="dialog" title={text('Ban account', 'احظر الحساب')} description={name}
    footer={<>
      <Button variant="quiet" disabled={busy} onClick={onClose}>{text('Cancel', 'إلغاء')}</Button>
      <Button variant="danger" disabled={reason.trim().length === 0 || reason.length > 300} pending={busy} onClick={() => { void submit(); }}>{text('Ban account', 'احظر الحساب')}</Button>
    </>}>
    <div className="flex flex-col gap-3">
      <Field label={text('Reason', 'السبب')} required hint={text('Seen only by the team.', 'بيتشاف من الفريق بس.')}>
        <TextArea rows={3} maxLength={300} autoFocus value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <p className="hm-meta">{text("They are signed out everywhere and can't sign in until you unban them.", 'هيتعمله تسجيل خروج من كل مكان ومش هيقدر يدخل لحد ما تلغي الحظر.')}</p>
      {error && <p role="alert" className="rounded-2xl bg-carnelian-b px-4 py-2 font-medium text-carnelian">{error}</p>}
    </div>
  </Sheet>;
}

function DeleteDialog({ name, lang, title, body, onClose, onConfirm }: { name: string; lang: 'en' | 'ar'; title: string; body: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  const { text } = useSubscriberText();
  const [typed, setTyped] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const submit = async () => {
    if (busy || typed !== 'DELETE') return;
    setBusy(true); setError('');
    try { await onConfirm(); }
    catch (caught) { setError(accountError(caught, lang)); setBusy(false); }
  };
  return <Sheet open onOpenChange={(open) => { if (!open && !busy) onClose(); }} kind="dialog" title={title} description={name}
    footer={<>
      <Button variant="quiet" disabled={busy} onClick={onClose}>{text('Cancel', 'إلغاء')}</Button>
      <Button variant="danger" disabled={typed !== 'DELETE'} pending={busy} onClick={() => { void submit(); }}>{title}</Button>
    </>}>
    <div className="flex flex-col gap-3">
      <p className="text-body text-hm-secondary"><bdi>{body}</bdi></p>
      <Field label={text('Type DELETE to confirm', 'اكتب DELETE للتأكيد')} required>
        <Input dir="ltr" placeholder="DELETE" value={typed} onChange={(event) => setTyped(event.target.value)} />
      </Field>
      {error && <p role="alert" className="rounded-2xl bg-carnelian-b px-4 py-2 font-medium text-carnelian">{error}</p>}
    </div>
  </Sheet>;
}
