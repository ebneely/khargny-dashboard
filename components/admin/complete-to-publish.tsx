"use client";

// Inbox → Complete to publish (PLACES-DIRECTION 13): the hidden places worth finishing
// first, highest 30-day views at the top, each row saying exactly what is missing.
// A row opens the edit page on the tab that holds its first missing check.

import * as React from "react";
import Link from "@/components/lang-link";
import { Eye, RefreshCw } from "lucide-react";
import { Button as KitButton, ButtonLink } from "@/components/hallmark/button";
import { Row } from "@/components/hallmark/list";
import { useDashboardCopy } from "./dashboard-text";
import { useDashboardLang } from "@/lib/dashboard-lang";
import {
  loadCompleteToPublish,
  loadMissingCheck,
  type CompleteToPublishPage,
} from "@/lib/api/complete-to-publish";
import { CHECK_META, MissingChips, MissingLegend } from "./publish-missing";
import { CardHead, CardMeta, QueueCard, QueueSection } from "./inbox-cards";
import { Pager } from "./pager";
import { localeFor } from "@/lib/locale";

const PAGE_SIZE = 20;

export function CompleteToPublish() {
  return (
    <QueueList
      kind="complete"
      heading="Complete to publish"
      title="Active places that are not 100% complete, highest views first. A place goes live by itself the moment it passes every required check."
      empty="Nothing here: every active place is complete."
    />
  );
}

/** Rule 11: publishable places missing a tracked check (price). */
export function MissingCheck({ check }: { check: 'price' }) {
  return (
    <QueueList
      kind="missing-price"
      heading="Missing price"
      check={check}
      title="Public places whose price is still missing. They are live; the price is tracked, not required. Highest views first."
      empty="Nothing here: every public place has a price."
    />
  );
}

function QueueList({
  kind,
  heading,
  check,
  title,
  empty,
}: {
  kind: 'complete' | 'missing-price';
  heading: string;
  /** The tracked check the "missing" queue lists (price). */
  check?: string;
  title: string;
  empty: string;
}) {
  const copy = useDashboardCopy();
  const { lang } = useDashboardLang();
  const text = (en: string, ar: string) => (lang === "ar" ? ar : en);
  const number = (value: number) => value.toLocaleString(localeFor(lang));
  const [offset, setOffset] = React.useState(0);
  const [reload, setReload] = React.useState(0);
  // One settled result per requested offset: a page is stale (and the list says
  // "loading") until its own offset comes back.
  const [state, setState] = React.useState<{
    offset: number;
    page: CompleteToPublishPage | null;
    error: boolean;
  }>({ offset: -1, page: null, error: false });

  // One stable loader per queue, so the effect does not re-run on every render.
  const load = React.useCallback(
    (skip: number) =>
      kind === 'missing-price'
        ? loadMissingCheck({
            check: check ?? 'price',
            limit: PAGE_SIZE,
            cursor: skip ? btoa(String(skip)) : null,
          })
        : loadCompleteToPublish({
            limit: PAGE_SIZE,
            cursor: skip ? btoa(String(skip)) : null,
          }),
    [kind, check],
  );

  React.useEffect(() => {
    let live = true;
    load(offset)
      .then((result) => {
        if (live) setState({ offset, page: result, error: false });
      })
      .catch(() => {
        if (live) setState({ offset, page: null, error: true });
      });
    return () => {
      live = false;
    };
  }, [offset, reload, load]);

  const busy = state.offset !== offset;
  const error = !busy && state.error;
  const page = busy ? null : state.page;
  const rows = page?.data ?? [];
  const total = page?.meta.total ?? 0;
  const pick = (ar: string | null | undefined, en: string | null | undefined) =>
    (lang === "ar" ? ar?.trim() || en?.trim() : en?.trim() || ar?.trim()) ||
    "—";

  const refresh = () => setReload((value) => value + 1);
  const empty_ = !busy && !error && rows.length === 0;
  return (
    <>
      <QueueSection
        title={copy(heading)}
        count={total}
        loading={busy && !page && !error}
        error={error ? copy("Could not load the list.") : null}
        onRetry={refresh}
        intro={<div className="space-y-2"><p className="max-w-[72ch] text-body text-hm-secondary">{copy(title)}</p><MissingLegend /></div>}
        actions={<KitButton variant="soft" data-ro-allow="true" icon={<RefreshCw aria-hidden="true" />} pending={busy} onClick={refresh}>{copy("Refresh")}</KitButton>}
        empty={empty_ ? { title: copy(empty), body: text("Places that need work show up here as soon as they do.", "الأماكن اللي محتاجة شغل بتظهر هنا أول ما تحتاج.") } : null}
      >
        {rows.map((row) => {
          const first = row.missing[0];
          const tab = first ? CHECK_META[first].tab : "details";
          const href = `/dashboard/places/${row.id}?tab=${tab}`;
          const other = pick(row.nameEn, row.name);
          return (
            <QueueCard key={row.id} className="space-y-3" data-place-id={row.id} data-missing={row.missing.join(",")}>
              <CardHead
                name={<Link href={href} className="hm-link font-bold" dir="auto">{pick(row.name, row.nameEn)}</Link>}
                chips={other !== pick(row.name, row.nameEn) ? <span className="min-w-0 truncate text-meta text-hm-secondary" dir="auto">{other}</span> : null}
                actions={<ButtonLink href={href} size="sm" variant="soft" data-ro-allow="true" icon={<Eye aria-hidden="true" />} aria-label={`${copy("Open the edit page")}: ${pick(row.name, row.nameEn)}`}>{copy("Open the edit page")}</ButtonLink>}
              />
              <div className="hm-grp text-body">
                <Row label={copy("City")}><span dir="auto">{pick(row.city.name, row.city.nameEn)}</span></Row>
                <Row label={copy("Views (30 days)")}><span className="tabular-nums">{number(row.views)}</span></Row>
              </div>
              <CardMeta>
                <MissingChips publish={{ publishable: false, checkedAt: null, missing: row.missing, counts: row.counts }} max={4} />
              </CardMeta>
            </QueueCard>
          );
        })}
      </QueueSection>
      {!error && (busy || total > 0) && (
        <Pager
          skip={offset}
          pageSize={PAGE_SIZE}
          total={total}
          count={rows.length}
          busy={busy}
          onPrevious={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          onNext={() => setOffset(offset + PAGE_SIZE)}
          previousDisabled={offset === 0}
          nextDisabled={!page?.meta.has_more}
        />
      )}
    </>
  );
}
