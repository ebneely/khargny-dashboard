'use client';
// The Hallmark kit's proof page (dev-only): every kit component in every state, default / hover /
// focus / disabled / busy, in EN and AR (the language toggle in the top panel flips the page).
// NOTE: the brief names app/dashboard/_kit/, but a `_`-prefixed folder is private in the app router
// (Next excludes it from routing, so it could never be opened or screenshotted); the page therefore
// lives at app/dashboard/kit/ and answers 404 outside development.
import * as React from 'react';
import { notFound } from 'next/navigation';
import { Ban, Check, Globe, Inbox, MapPin, Plus, Trash2, Wifi, Wrench } from 'lucide-react';
import { Avatar, AvatarStack } from '@/components/hallmark/avatar';
import { Button, ButtonLink } from '@/components/hallmark/button';
import { AppChip, Chip, PriorityChip, RoleChip, StatusChip } from '@/components/hallmark/chip';
import { Checkbox, Progress, RadioGroup, Switch } from '@/components/hallmark/controls';
import { Banner, EmptyState, ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Field, Input, PersonPicker, Select, TextArea } from '@/components/hallmark/fields';
import { AppIcon } from '@/components/hallmark/icon';
import { Group, PageHeader, Row, SectionTitle, Table, Td } from '@/components/hallmark/list';
import { GateMarks, Mark, StepMarks } from '@/components/hallmark/mark';
import { Menu } from '@/components/hallmark/menu';
import { Person } from '@/components/hallmark/person';
import { Picker } from '@/components/hallmark/picker';
import { Segmented } from '@/components/hallmark/segmented';
import { Sheet } from '@/components/hallmark/sheet';
import { Toaster, toast } from '@/components/hallmark/toast';
import { ActionBar } from '@/components/hallmark/action-bar';
import { useKitCopy } from '@/components/hallmark/kit-text';

const PEOPLE = [
  { id: 'u-1', name: 'Youssef Hosny', email: 'youssef@5argny.com', phone: '+20 100 000 0001', title: 'Support lead', roles: ['super_admin', 'employee'] },
  { id: 'u-2', name: 'Mona Adel', email: 'mona@5argny.com', title: 'Editor', roles: ['employee'] },
  { id: 'u-3', name: 'Kareem Nabil', email: 'kareem@5argny.com', title: 'Data', roles: ['tech_team_lead', 'employee'] },
];

const CITIES = [
  { value: 'all', label: 'Any city' }, { value: 'cairo', label: 'Cairo' }, { value: 'alex', label: 'Alexandria' },
  { value: 'giza', label: 'Giza' }, { value: 'sharm', label: 'Sharm El Sheikh' }, { value: 'luxor', label: 'Luxor' },
  { value: 'aswan', label: 'Aswan' }, { value: 'dahab', label: 'Dahab' },
];

export default function KitPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  const t = useKitCopy();
  // Interactive states so every control can be tried: hover and focus are checked with the pointer.
  const [seg, setSeg] = React.useState('all' as string);
  const [segSm, setSegSm] = React.useState('en' as string);
  const [pick, setPick] = React.useState('cairo');
  const [pickMany, setPickMany] = React.useState('all');
  const [checked, setChecked] = React.useState(true);
  const [checkedOff, setCheckedOff] = React.useState(false);
  const [sw, setSw] = React.useState(true);
  const [radio, setRadio] = React.useState('now' as string | null);
  const [select, setSelect] = React.useState('live' as string | null);
  const [person, setPerson] = React.useState<string | null>('u-2');
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [sideOpen, setSideOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const section = (title: string, children: React.ReactNode) => (
    <section className="mb-8">
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  );

  return (
    <Toaster>
      <div className="hallmark min-w-0">
        <PageHeader
          title="Hallmark kit"
          sub="Every component of the kit, in every state. Hover, focus and press anything; the language toggle in the top panel flips the whole page."
          chips={<>
            <Chip tone="malachite">Live</Chip>
            <Chip tone="amber">Draft</Chip>
            <Chip tone="carnelian">Past the 48 h promise</Chip>
          </>}
          actions={<>
            <Button variant="soft" icon={<Plus />}>Secondary action</Button>
            <Button variant="primary" icon={<Check />} pending={saving} onClick={() => { setSaving(true); window.setTimeout(() => { setSaving(false); toast('Applied. Live on the website now.', { tone: 'ok' }); }, 900); }}>Apply</Button>
          </>}
        />

        {section('Buttons — plain, quiet, soft, primary, danger · sizes · icon · busy · disabled', <>
          <Group>
            <Row label="Sizes"><span className="flex flex-wrap items-center gap-2"><Button size="sm" variant="soft">Small</Button><Button size="md" variant="soft">Medium</Button><Button size="lg" variant="soft">Large</Button></span></Row>
            <Row label="Variants"><span className="flex flex-wrap items-center gap-2"><Button variant="plain">Plain</Button><Button variant="quiet">Quiet</Button><Button variant="soft">Soft</Button><Button variant="primary" icon={<Check />}>Primary</Button><Button variant="danger" icon={<Trash2 />}>Danger</Button></span></Row>
            <Row label="Icon only"><span className="flex flex-wrap items-center gap-2"><Button iconOnly label="Add" variant="soft" icon={<Plus />} /><Button iconOnly label="Delete" variant="soft" icon={<Trash2 />} /><Button iconOnly label="Blocked" variant="soft" icon={<Ban />} disabled /></span></Row>
            <Row label="Busy"><span className="flex flex-wrap items-center gap-2"><Button variant="primary" pending>Applying…</Button><Button variant="primary" disabled>Disabled</Button></span></Row>
            <Row label="Shortcut + link"><span className="flex flex-wrap items-center gap-2"><Button variant="soft" shortcut="A">Apply with A</Button><ButtonLink href="/dashboard" variant="soft">A link pill</ButtonLink></span></Row>
          </Group>
        </>)}

        {section('Chips — every tone, status, priority, app, role', <>
          <Group>
            <Row label="Tones"><span className="flex flex-wrap items-center gap-2">
              <Chip tone="lapis"><Inbox className="size-3" />Lapis</Chip>
              <Chip tone="faience">Faience</Chip><Chip tone="amber">Amber</Chip><Chip tone="amethyst">Amethyst</Chip>
              <Chip tone="malachite">Malachite</Chip><Chip tone="carnelian">Carnelian</Chip><Chip tone="basalt">Basalt</Chip>
              <Chip tone="neutral">Neutral</Chip><Chip tone="ink">Ink</Chip><Chip tone="gold">Gold tone</Chip>
            </span></Row>
            <Row label="Statuses"><span className="flex flex-wrap items-center gap-2">
              <StatusChip status="new" /><StatusChip status="assigned" /><StatusChip status="in_progress" />
              <StatusChip status="waiting" /><StatusChip status="resolved" /><StatusChip status="closed" />
              <StatusChip kind="esc" status="fixed" /><StatusChip kind="esc" status="wont_fix" />
            </span></Row>
            <Row label="Priority + app + role"><span className="flex flex-wrap items-center gap-2">
              <PriorityChip priority={{ id: 'p-critical', name: 'Critical', nameAr: 'حرج' }} />
              <AppChip system={{ id: 'app-1', name: 'Website', nameAr: 'الموقع', icon: 'wifi' }} />
              <RoleChip role="super_admin" /><RoleChip role="employee" />
            </span></Row>
          </Group>
        </>)}

        {section('Segmented — 30 px with 13 px labels, spring thumb', <>
          <Group>
            <Row label="Period"><Segmented label="Numbers window" value={seg} onChange={setSeg} options={[{ value: 'live', label: 'Live now' }, { value: '24h', label: '24 h' }, { value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }, { value: 'all', label: 'All time' }]} /></Row>
            <Row label="Small"><Segmented size="sm" label="Language" value={segSm} onChange={setSegSm} options={[{ value: 'en', label: 'EN' }, { value: 'ar', label: 'ع' }]} /></Row>
          </Group>
        </>)}

        {section('Picker — the pill that morphs into a glass sheet', <>
          <Group>
            <Row label="City"><Picker prefix="City" label="City" value={pick} onChange={setPick} options={CITIES} className="self-start" /></Row>
            <Row label="Searchable"><Picker prefix="Activity" label="Activity" value={pickMany} onChange={setPickMany} options={[
              { value: 'all', label: 'Any activity' }, { value: 'cafes', label: 'Cafes' }, { value: 'restaurants', label: 'Restaurants' },
              { value: 'shops', label: 'Shops' }, { value: 'parks', label: 'Parks' }, { value: 'museums', label: 'Museums' },
              { value: 'gyms', label: 'Gyms' }, { value: 'salons', label: 'Salons' }, { value: 'clinics', label: 'Clinics' },
            ]} /></Row>
          </Group>
        </>)}

        {section('Fields — label, hint, error, required, optional · input, textarea, select, person picker', <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Place name" required htmlFor="kit-name"><Input id="kit-name" placeholder="Cairo Tower" /></Field>
            <Field label="Phone" hint="An international number with its country code." htmlFor="kit-phone"><Input id="kit-phone" dir="ltr" placeholder="+20 …" /></Field>
            <Field label="Notes" optional htmlFor="kit-notes"><TextArea id="kit-notes" placeholder="Anything worth remembering" /></Field>
            <Field label="Status" htmlFor="kit-select"><Select id="kit-select" ariaLabel="Status" value={select} onChange={setSelect} options={[{ value: 'live', label: 'Live' }, { value: 'draft', label: 'Draft' }, { value: 'hidden', label: 'Hidden — incomplete', hint: 'needs details' }]} /></Field>
            <Field label="Owner" htmlFor="kit-person"><PersonPicker id="kit-person" people={PEOPLE} value={person} onChange={setPerson} /></Field>
            <Field label="Broken field" error="Enter a valid international number with its country code (+…)." htmlFor="kit-bad"><Input id="kit-bad" aria-invalid defaultValue="0100" /></Field>
          </div>
        </>)}

        {section('Controls — checkbox, switch, radio group, progress', <>
          <Group>
            <Row><div className="space-y-1">
              <Checkbox checked={checked} onChange={setChecked} label="Selection follows the row" hint="Checked, default state" />
              <Checkbox checked={checkedOff} onChange={setCheckedOff} label="Unchecked" />
              <Checkbox checked={false} onChange={() => {}} label="Disabled" disabled />
            </div></Row>
            <Row><div className="w-full max-w-sm space-y-2">
              <Switch checked={sw} onChange={setSw} label="Switch follows the row" hint="On" />
              <Switch checked={false} onChange={() => {}} label="Disabled switch" disabled />
            </div></Row>
            <Row><div className="w-full max-w-sm"><RadioGroup label="Show" value={radio} onChange={setRadio} options={[
              { value: 'now', label: 'Now' }, { value: 'week', label: 'This week', hint: 'seven days' }, { value: 'later', label: 'Later', disabled: true },
            ]} /></div></Row>
            <Row><div className="w-full max-w-sm space-y-2"><Progress value={62} label="Progress" /><Progress value={12} label="Low" /></div></Row>
          </Group>
        </>)}

        {section('Group and Row — facts as an inset list', <>
          <Group title="Correction" action={<Chip tone="lapis">Phone</Chip>}>
            <Row label="Now">0100 000 0000</Row>
            <Row label="Suggested">+20 100 000 0000</Row>
            <Row label="Empty value">—</Row>
          </Group>
        </>)}

        {section('Table — one row style', <>
          <Table head={['Place', 'City', 'Status', 'Actions']}>
            <tr>
              <Td><a className="hm-link font-semibold" href="#kit">Koshary Abou Tarek</a></Td>
              <Td>Cairo</Td>
              <Td><Chip tone="malachite">Live</Chip></Td>
              <Td className="text-end"><Button size="sm" variant="soft" icon={<Check />}>Apply</Button></Td>
            </tr>
            <tr>
              <Td><a className="hm-link font-semibold" href="#kit">Sea Bass</a></Td>
              <Td>Alexandria</Td>
              <Td><Chip tone="amber">Draft</Chip></Td>
              <Td className="text-end"><Button size="sm" variant="soft" icon={<Ban />}>Reject</Button></Td>
            </tr>
          </Table>
        </>)}

        {section('Feedback — empty, banners, skeleton, error', <>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <EmptyState icon={<Inbox />} title="No corrections waiting" body="New ones land here." action={<Button variant="soft" size="sm" icon={<Plus />}>Add a place</Button>} />
            <div className="space-y-2">
              <Banner tone="info"><Wifi className="size-4" />Everything is in order.</Banner>
              <Banner tone="warn">This correction is past the 48 h promise.</Banner>
              <Banner tone="error">Something did not load. <Button size="sm" variant="soft" className="bg-content">Try again</Button></Banner>
              <Banner tone="ok">Applied. Live on the website now.</Banner>
              <ErrorState onRetry={() => toast('Retrying…')} />
              <Skeleton lines={3} />
            </div>
          </div>
        </>)}

        {section('Avatar, stack and Person — the popover profile card', <>
          <Group>
            <Row label="Sizes"><span className="flex items-center gap-2"><Avatar user={PEOPLE[0]} size="sm" /><Avatar user={PEOPLE[0]} size="md" /><Avatar user={PEOPLE[0]} size="lg" /><Avatar user={PEOPLE[0]} size="xl" /></span></Row>
            <Row label="Stack"><AvatarStack users={PEOPLE} /></Row>
            <Row label="Person"><span className="flex flex-wrap items-center gap-4"><Person user={PEOPLE[0]} /><Person user={PEOPLE[1]} /></span></Row>
          </Group>
        </>)}

        {section('Mark — the stamp, every state', <>
          <Group>
            <Row label="States"><span className="flex items-end gap-3">
              <Mark state="struck" icon={Globe} label="Done" /><Mark state="pending" icon={Globe} label="Pending" />
              <Mark state="na" icon={Globe} label="Not applicable" /><Mark state="skip" icon={Globe} label="Skipped" />
              <Mark state="reverted" icon={Wrench} label="Reverted" /><Mark state="struck" size="lg" icon={Globe} label="Done" />
            </span></Row>
            <Row label="Gates"><GateMarks escalations={[
              { id: 'e1', kind: 'dev_bug', number: 'ESC-1', status: 'closed', fixed: false, productionState: 'done' },
              { id: 'e2', kind: 'it_task', number: 'ESC-2', status: 'in_progress', fixed: false, productionState: null },
            ]} /></Row>
            <Row label="Steps"><StepMarks steps={[
              { environment: 'local', isProduction: false, state: 'done', skipKind: null },
              { environment: 'staging', isProduction: false, state: 'not_applicable', skipKind: 'hotfix' },
              { environment: 'production', isProduction: true, state: 'pending', skipKind: null },
            ]} /></Row>
            <Row label="Icons"><span className="flex items-center gap-3 text-label"><AppIcon name="printer" /><AppIcon name="mail" /><AppIcon name="wifi" /><AppIcon name="chart-line" /><AppIcon name="missing" /></span></Row>
          </Group>
        </>)}

        {section('Menu, Sheet and Toast', <>
          <Group>
            <Row label="Menu"><Menu label="More actions" trigger={<Button variant="soft" icon={<MapPin />}>Open menu</Button>} items={[
              { label: 'Edit', icon: <Plus />, shortcut: 'E', onSelect: () => toast('Edit') },
              { label: 'Duplicate', icon: <AppIcon name="box" />, onSelect: () => toast('Duplicated', { tone: 'ok' }) },
              'separator' as const,
              { label: 'Delete', icon: <Trash2 />, danger: true, onSelect: () => toast('Deleted', { tone: 'error' }) },
            ]} /></Row>
            <Row label="Sheet"><span className="flex flex-wrap gap-2">
              <Button variant="soft" onClick={() => setSheetOpen(true)}>Centered dialog</Button>
              <Button variant="soft" onClick={() => setSideOpen(true)}>Side sheet</Button>
              <Button variant="soft" onClick={() => toast('Saved.', { tone: 'ok' })}>Success toast</Button>
              <Button variant="soft" onClick={() => toast('Could not save.', { tone: 'error' })}>Error toast</Button>
            </span></Row>
          </Group>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen} title="Apply this correction?" description="A clear phone, name, pin or full week of hours replaces the place’s value at once.">
            <Group><Row label="Now">0100 000 0000</Row><Row label="Suggested">+20 100 000 0000</Row></Group>
            <div className="mt-4 flex justify-end gap-2"><Button variant="soft" onClick={() => setSheetOpen(false)}>{t('Close')}</Button><Button variant="primary" onClick={() => { setSheetOpen(false); toast('Applied.', { tone: 'ok' }); }}>Confirm</Button></div>
          </Sheet>
          <Sheet open={sideOpen} onOpenChange={setSideOpen} title="Side sheet" kind="side">
            <p className="text-hm-secondary">A side sheet leaves along the same path it came from.</p>
          </Sheet>
        </>)}

        {section('ActionBar — the floating glass capsule', <>
          <p className="mb-3 max-w-[72ch] text-hm-secondary">The finalizing bar floats at the bottom of the page area, hugging its content, growing and shrinking from the middle.</p>
        </>)}

        <ActionBar>
          <span className="hm-meta px-2 tabular-nums">4 corrections · 2 places</span>
          <Button variant="soft" icon={<Ban />}>Reject</Button>
          <Button variant="primary" icon={<Check />} pending={saving} onClick={() => { setSaving(true); window.setTimeout(() => { setSaving(false); toast('Applied.', { tone: 'ok' }); }, 900); }}>Apply</Button>
        </ActionBar>
      </div>
    </Toaster>
  );
}
