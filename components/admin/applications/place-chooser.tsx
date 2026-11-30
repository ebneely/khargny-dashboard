'use client';

// Pick one catalogue place by name: a search field, up to eight results as kit rows, the chosen place as a chip.
import * as React from 'react';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Input } from '@/components/hallmark/fields';
import { adminApi } from '@/lib/api/admin-client';
import { searchPickerPlaces } from '@/lib/place-picker-search';
import { useDashboardLang } from '@/lib/dashboard-lang';
import { useSubscriberText } from '../subscriber-ui';

type Found = { id: string; name: string; nameEn?: string | null };

export function PlaceChooser({ value, onChange, disabled }: { value: string | null; onChange: (id: string | null) => void; disabled?: boolean }) {
  const { text } = useSubscriberText();
  const { pick } = useDashboardLang();
  const [query, setQuery] = React.useState('');
  const [found, setFound] = React.useState<{ term: string; items: Found[]; failed: boolean } | null>(null);
  const [chosen, setChosen] = React.useState<Found | null>(null);
  const term = query.trim();
  const searching = term.length >= 2;
  const current = searching && found?.term === term ? found : null;
  const loading = searching && !current;
  const results = current?.items ?? [];
  const shown = chosen && chosen.id === value ? chosen : null;

  // Show the name of a place that was already saved on the application.
  React.useEffect(() => {
    if (!value || chosen?.id === value) return;
    let live = true;
    adminApi.get<{ place?: Found } & Partial<Found>>(`/v1/admin/places/${value}`).then((res) => { const place = res.place ?? res; if (live) setChosen({ id: value, name: place.name ?? value.slice(0, 8), nameEn: place.nameEn }); }).catch(() => { if (live) setChosen({ id: value, name: value.slice(0, 8) }); });
    return () => { live = false; };
  }, [value, chosen?.id]);

  React.useEffect(() => {
    if (term.length < 2) return;
    let live = true;
    const timer = window.setTimeout(() => {
      searchPickerPlaces({ search: term, limit: 8, skip: 0 }).then((list) => { if (live) setFound({ term, items: list.items, failed: false }); }).catch(() => { if (live) setFound({ term, items: [], failed: true }); });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [term]);

  return <div className="flex flex-col gap-2">
    {shown && <div className="flex items-center gap-2"><Chip tone="lapis">{pick(shown.name, shown.nameEn)}</Chip>
      {!disabled && <Button variant="quiet" size="sm" iconOnly label={text('Remove the place', 'شيل المكان')} icon={<X aria-hidden />} onClick={() => onChange(null)} />}</div>}
    {!disabled && <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text('Search a place by name', 'دوّر على مكان بالاسم')} aria-label={text('Search a place by name', 'دوّر على مكان بالاسم')} />}
    {loading && <p className="hm-meta" role="status">{text('Searching…', 'بندوّر…')}</p>}
    {current?.failed && <p className="hm-meta text-danger" role="alert">{text('The search failed. Try again.', 'البحث فشل. جرّب تاني.')}</p>}
    {current && !current.failed && results.length === 0 && <p className="hm-meta">{text('No place matches.', 'مفيش مكان بالاسم ده.')}</p>}
    {results.length > 0 && <ul className="hm-grp" aria-label={text('Places found', 'الأماكن اللي لقيناها')}>
      {results.map((place) => <li key={place.id}><button type="button" className="flex min-h-9 w-full items-center gap-2 px-3 text-start hover:bg-fill" onClick={() => { setChosen(place); onChange(place.id); setQuery(''); }}>
        <span className="min-w-0 flex-1 truncate" dir="auto">{pick(place.name, place.nameEn)}</span>{value === place.id && <Check className="size-4" aria-hidden />}</button></li>)}
    </ul>}
  </div>;
}
