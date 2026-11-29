// App icons by name (lists store the icon name). Lucide, as animate-ui offers; animated ones live in
// animate-ui/icons and are used where motion carries meaning (bell, send, search).
// Ported unchanged from E:\GE\ge_ticker\web\src\components\ui\icon.tsx (no imports to fix).
import {
  Archive, ChartLine, CircleHelp, LayoutPanelLeft, Mail, Printer, Wifi, Box, Globe, Laptop, FlaskConical, Wrench, type LucideIcon,
} from 'lucide-react';

const APP: Record<string, LucideIcon> = {
  'chart-line': ChartLine,
  'layout-panel-left': LayoutPanelLeft,
  mail: Mail,
  wifi: Wifi,
  printer: Printer,
  'circle-help': CircleHelp,
  archive: Archive,
  box: Box,
};
export const APP_ICON_NAMES = Object.keys(APP);

export function AppIcon({ name, className }: { name?: string; className?: string }) {
  const I = (name && APP[name]) || Box;
  return <I className={className} aria-hidden strokeWidth={1.75} />;
}

/** Environment step icons: Local = laptop, Staging = flask, Production = globe; IT tasks = wrench. */
export function stepIcon(env: string, isProduction: boolean): LucideIcon {
  if (isProduction) return Globe;
  if (/stag|uat|test/i.test(env)) return FlaskConical;
  return Laptop;
}
export const ItIcon = Wrench;
