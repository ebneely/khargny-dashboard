'use client';

// The Inbox: a notifications feed (b43 W18). One line per thing a person sent or did, grouped
// under day headings, each row a link to where it is answered in Applications (W17). The choice
// of category lives in the address (?category=, a new category remounts the list); Show more
// walks the server's cursor. Every state is designed: first load (skeleton rows), empty, 404
// (the backend is not deployed yet), any other error (retry), and a failed Show more keeps the
// list and retries beside it.
import * as React from 'react';
import Link from '@/components/lang-link';
import { CalendarPlus, FileBadge, Flag, Image, MessageCircle, MessageSquareWarning, QrCode, Receipt, Route, SquarePen, Store, UserCog, UserPlus, Video, Wallet, type LucideIcon } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { EmptyState, ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Group, PageHeader, Row } from '@/components/hallmark/list';
import { Segmented } from '@/components/hallmark/segmented';
import { useRouter } from '@/lib/dash-router';
import { AdminApiError } from '@/lib/api/admin-client';
import { loadNotifications, notificationHref, notificationText, NOTIFICATION_CATEGORIES, type Notification, type NotificationsPage } from '@/lib/api/notifications';
import { useSubscriberText } from './subscriber-ui';

/** One lucide icon per kind, kept in one map (a 28 px mark at the row's start edge). */
const KIND_ICON: Record<Notification['kind'], LucideIcon> = {
  correction: SquarePen,
  report: Flag,
  owner_request: UserCog,
  photo: Image,
  video: Video,
  owner_event: CalendarPlus,
  message: MessageCircle,
  renewal: Receipt,
  place_application: Store,
  monetize: Wallet,
  lister_application: UserPlus,
  host_papers: FileBadge,
  scan_request: QrCode,
  trip: Route,
  trip_report: MessageSquareWarning,
};

type Category = (typeof NOTIFICATION_CATEGORIES)[number] | 'all';

/** The row's time: English 12-hour Cairo time, English digits in both languages. */
const TIME = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit', hour12: true });
/** The row's Cairo calendar day, as a sortable key ("2026-12-03"). */
const DAY_KEY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
/** An older day's heading: "Wed 3 Dec", English digits in both languages. */
const DAY_LABEL = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', weekday: 'short', day: 'numeric', month: 'short' });

export function NotificationsPage() {
  return <React.Suspense fallback={<Skeleton lines={6} />}><FeedPage /></React.Suspense>;
}

function FeedPage() {
  const { text } = useSubscriberText();
  const params = useSearchParams();
  const router = useRouter();
  const asked = params.get('category');
  const category: Category = NOTIFICATION_CATEGORIES.some((value) => value === asked) ? asked as Category : 'all';
  const open = (next: string) => router.replace(next === 'all' ? '/dashboard/inbox' : `/dashboard/inbox?category=${next}`);
  return <div className="min-w-0 space-y-4">
    <PageHeader title={text('Inbox', 'الوارد')} sub={text('Everything people sent or did on 5argny, newest first.', 'كل اللي الناس بعتوه أو عملوه على خرجني، الأحدث الأول')} />
    <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
      <Segmented<Category> label={text('Categories', 'التصنيفات')} value={category} onChange={open}
        options={[
          { value: 'all', label: text('All', 'الكل') },
          { value: 'requests', label: text('Requests', 'طلبات') },
          { value: 'content', label: text('Content', 'محتوى') },
          { value: 'reports', label: text('Reports', 'بلاغات') },
          { value: 'messages', label: text('Messages', 'رسايل') },
          { value: 'money', label: text('Money', 'فلوس') },
        ]} />
    </div>
    <Feed key={category} category={category} />
  </div>;
}

function Feed({ category }: { category: Category }) {
  const { text, lang } = useSubscriberText();
  const feed = useNotifications(category);
  // Today and Yesterday are read once per mount, not on every render.
  const [now] = React.useState(() => Date.now());
  const todayKey = DAY_KEY.format(new Date(now));
  const yesterdayKey = DAY_KEY.format(new Date(now - 86_400_000));
  // Rows arrive newest first, so one day's rows are contiguous: walk them into day groups.
  const days: { key: string; label: string; items: Notification[] }[] = [];
  for (const item of feed.data?.items ?? []) {
    const date = new Date(item.createdAt);
    const key = Number.isNaN(date.getTime()) ? 'unknown' : DAY_KEY.format(date);
    const last = days[days.length - 1];
    if (last?.key === key) last.items.push(item);
    else days.push({ key, label: key === todayKey ? text('Today', 'النهارده') : key === yesterdayKey ? text('Yesterday', 'امبارح') : key === 'unknown' ? '—' : DAY_LABEL.format(date), items: [item] });
  }
  if (feed.error instanceof AdminApiError && feed.error.status === 404) {
    return <ErrorState message={text('The feed arrives with the next backend update.', 'الوارد هيشتغل مع تحديث الباك إند الجاي.')} />;
  }
  if (feed.error) return <ErrorState retryLabel={text('Try again', 'حاول تاني')} onRetry={feed.reload} />;
  if (feed.loading || !feed.data) return <Skeleton lines={6} />;
  if (!feed.data.items.length) return <EmptyState title={text('Nothing new here.', 'مفيش جديد هنا.')} />;
  return <div className="space-y-4">
    {days.map((day) => <Group key={day.key} title={day.label}>{day.items.map((item) => {
      const Icon = KIND_ICON[item.kind];
      return <Row key={item.id} className="p-0">
        <Link href={notificationHref(item)} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-start transition-colors hover:bg-fill focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus)]">
          <Icon className="size-7 shrink-0 text-tertiary" aria-hidden />
          <span dir="auto" className="min-w-0 flex-1 truncate text-body">{notificationText(item, lang)}</span>
          {item.waiting && <Chip tone="gold" className="shrink-0">{text('Waiting', 'مستني')}</Chip>}
          <time dateTime={item.createdAt} dir="ltr" className="hm-meta shrink-0 tabular-nums">{TIME.format(new Date(item.createdAt))}</time>
        </Link>
      </Row>;
    })}</Group>)}
    {feed.data.next !== null && <div className="flex flex-col items-start gap-2">
      <Button variant="soft" size="sm" pending={feed.moreLoading} onClick={feed.loadMore}>{text('Show more', 'اعرض أكتر')}</Button>
      {feed.moreError && <ErrorState retryLabel={text('Try again', 'حاول تاني')} onRetry={feed.loadMore} />}
    </div>}
  </div>;
}

/** One category's pages, newest first: the first page, then the cursor's pages appended by Show more. */
function useNotifications(category: Category) {
  const [data, setData] = React.useState<NotificationsPage | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<Error | null>(null);
  const [moreLoading, setMoreLoading] = React.useState(false);
  const [moreError, setMoreError] = React.useState<Error | null>(null);
  const fetchPage = React.useCallback(() => loadNotifications({ category: category === 'all' ? undefined : category }), [category]);
  // The effect only starts the request; every state lands in the promise's callbacks.
  React.useEffect(() => {
    let live = true;
    fetchPage()
      .then((page) => { if (live) { setData(page); setError(null); } })
      .catch((caught) => { if (live) setError(caught instanceof Error ? caught : new Error('Request failed.')); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [fetchPage]);
  const reload = React.useCallback(() => {
    setLoading(true);
    setError(null);
    void fetchPage()
      .then((page) => { setData(page); setError(null); })
      .catch((caught) => setError(caught instanceof Error ? caught : new Error('Request failed.')))
      .finally(() => setLoading(false));
  }, [fetchPage]);
  const loadMore = React.useCallback(() => {
    const before = data?.next;
    if (!before || moreLoading) return;
    setMoreLoading(true);
    setMoreError(null);
    loadNotifications({ category: category === 'all' ? undefined : category, before })
      .then((page) => setData((prev) => prev ? { items: [...prev.items, ...page.items], next: page.next } : prev))
      .catch((caught) => setMoreError(caught instanceof Error ? caught : new Error('Request failed.')))
      .finally(() => setMoreLoading(false));
  }, [category, data?.next, moreLoading]);
  return { data, loading, error, reload, moreLoading, moreError, loadMore };
}
