'use client';

// Row 11: "Adjust frame" for team uploads (place gallery photos, menu item photos, city covers).
// The photo sits in the place-card ratio; drag to move, the slider (or the wheel) zooms 1x-3x, arrow
// keys nudge; a small square thumb previews the list look. Reset clears the frame ({"frame": null});
// Save PATCHes it. Not a crop: the uploaded file is untouched. Transforms only while dragging (60 fps).
import * as React from 'react';
import { Move, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Banner } from '@/components/hallmark/feedback';
import { Sheet } from '@/components/hallmark/sheet';
import { CENTRE, clampZoom, dragFocus, frameStyle, type PhotoFocus } from '@/lib/photo-frame';
import { useSubscriberText } from './subscriber-ui';

/** The place card's ratio (the main surface these photos feed). */
const CARD_RATIO = 4 / 3;

export function FrameEditor({ open, src, focus, title, onSave, onClose }: {
  open: boolean;
  src: string | null;
  focus: PhotoFocus | undefined;
  title?: string;
  onSave: (focus: PhotoFocus) => Promise<unknown>;
  onClose: () => void;
}) {
  const { text } = useSubscriberText();
  const [draft, setDraft] = React.useState<PhotoFocus>(focus ?? null);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [shown, setShown] = React.useState(open);
  if (shown !== open) { setShown(open); if (open) { setDraft(focus ?? null); setFailed(false); } }
  const box = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ x: number; y: number; from: NonNullable<PhotoFocus> } | null>(null);
  const current = draft ?? CENTRE;
  const changed = JSON.stringify(draft) !== JSON.stringify(focus ?? null);

  // The wheel zooms without scrolling the page (a passive listener could not stop the scroll).
  React.useEffect(() => {
    const node = box.current;
    if (!node || !open) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setDraft((value) => { const base = value ?? CENTRE; return { ...base, zoom: clampZoom(base.zoom - event.deltaY * 0.002) }; });
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [open, src]);

  const onPointerDown = (event: React.PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, from: current };
  };
  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag.current || !box.current) return;
    const rect = box.current.getBoundingClientRect();
    setDraft(dragFocus(drag.current.from, event.clientX - drag.current.x, event.clientY - drag.current.y, rect.width, rect.height));
  };
  const onPointerUp = () => { drag.current = null; };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setDraft({ ...current, x: Math.min(1, Math.max(0, current.x + move[0])), y: Math.min(1, Math.max(0, current.y + move[1])) });
  };

  const save = async () => {
    if (busy) return;
    setBusy(true); setFailed(false);
    try { await onSave(draft); toast.success(draft ? text('Frame saved.', 'الإطار اتحفظ.') : text('Frame reset to the centre.', 'الإطار رجع للنص.')); onClose(); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  };

  return <Sheet open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }} width="lg"
    title={text('Adjust frame', 'اظبط الإطار')}
    description={title ?? text('Drag the photo to choose what stays in view. The file itself is not cut.', 'اسحب الصورة واختار الجزء اللي يبان. الصورة نفسها مش بتتقص.')}
    footer={<>
      <Button variant="quiet" icon={<RotateCcw aria-hidden />} disabled={busy || draft === null} onClick={() => setDraft(null)}>{text('Reset', 'رجّع زي ما كانت')}</Button>
      <span className="flex-1" />
      <Button variant="quiet" disabled={busy} onClick={onClose}>{text('Back', 'رجوع')}</Button>
      <Button variant="primary" pending={busy} disabled={busy || !changed} onClick={() => { void save(); }}>{busy ? text('Saving…', 'بيتحفظ…') : text('Save', 'احفظ')}</Button>
    </>}>
    <div className="space-y-4">
      {failed && <Banner tone="error" action={<Button size="sm" variant="soft" className="bg-content" onClick={() => { void save(); }}>{text('Try again', 'حاول تاني')}</Button>}>{text('Couldn’t save the framing. Try again.', 'معرفناش نحفظ الظبط. جرّب تاني.')}</Banner>}
      <div ref={box} role="application" tabIndex={0} aria-label={text('Photo frame. Drag or use the arrow keys to move; the wheel zooms.', 'إطار الصورة. اسحب أو استخدم الأسهم للتحريك؛ العجلة بتقرّب.')}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onKeyDown={onKeyDown}
        className="relative w-full cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-fill outline-none focus-visible:shadow-[0_0_0_2px_var(--focus)] active:cursor-grabbing"
        style={{ aspectRatio: CARD_RATIO }}>
        {/* A plain img: the frame is CSS on the original file (next/image would add its own sizing). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} alt="" draggable={false} className="pointer-events-none size-full object-cover" style={frameStyle(current)} />}
        <span className="pointer-events-none absolute start-2 top-2"><Chip tone="neutral" icon={<Move aria-hidden />}>{text('Drag to move', 'اسحب للتحريك')}</Chip></span>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex min-w-56 flex-1 items-center gap-3">
          <span className="text-meta font-semibold text-hm-secondary">{text('Zoom', 'تقريب')}</span>
          <input type="range" min={1} max={3} step={0.01} value={current.zoom} onChange={(event) => setDraft({ ...current, zoom: clampZoom(Number(event.target.value)) })} className="flex-1 accent-[var(--tint)]" aria-valuetext={`${current.zoom.toFixed(2)}x`} />
          <span className="w-12 text-end text-meta tabular-nums" dir="ltr">{current.zoom.toFixed(1)}x</span>
        </label>
        <div className="flex items-center gap-2">
          <span className="text-meta text-tertiary">{text('Thumb', 'المصغّرة')}</span>
          <span className="block size-16 overflow-hidden rounded-xl bg-fill shadow-[0_0_0_1px_var(--line)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {src && <img src={src} alt="" className="size-full object-cover" style={frameStyle(current)} />}
          </span>
        </div>
      </div>
      <p className="hm-meta">{draft === null ? text('No frame: the photo is shown from its centre.', 'من غير إطار: الصورة بتظهر من النص.') : text(`Point ${Math.round(current.x * 100)}% · ${Math.round(current.y * 100)}%, zoom ${current.zoom.toFixed(1)}x.`, `النقطة ${Math.round(current.x * 100)}% · ${Math.round(current.y * 100)}%، تقريب ${current.zoom.toFixed(1)}x.`)}</p>
    </div>
  </Sheet>;
}
