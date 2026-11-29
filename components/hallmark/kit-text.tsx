'use client';
// The kit's copy and language. The reference (GE ticker) reads next-intl; this dashboard keeps its
// own copy map (lib/dashboard-copy.ts, key = the exact English string), so the kit reads the same
// language the shell does: English passes through, Arabic comes from the copy map, unknown keys fall
// back to English. Kit strings live in lib/hallmark-copy.ts.
import * as React from 'react';
import { useOptionalDashboardLang } from '@/lib/dashboard-lang';
import { translateDashboardCopy } from '@/lib/dashboard-copy';

export function useKitLang(): 'ar' | 'en' {
  return useOptionalDashboardLang()?.lang ?? 'en';
}

/** The kit's one copy hook: `t('Close')` → «إغلاق» on an Arabic page. */
export function useKitCopy() {
  const lang = useKitLang();
  return React.useCallback((value: string) => translateDashboardCopy(value, lang), [lang]);
}
