import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth-server';
import { foldKuma, type SystemStatusBody } from '@/lib/uptime-status';

// Server-side so the browser never talks to Kuma. Both documents are the public status page's own
// JSON (no secrets); KUMA_URL can point at the docker-network address instead of the public host.
const KUMA = (process.env.KUMA_URL || 'https://status-admin.5argny.com').replace(/\/+$/, '');
const SLUG = '5argny';
const TTL_MS = 30_000;

let cached: { at: number; body: SystemStatusBody } | null = null;

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${KUMA}/api/status-page/${path}`, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Kuma ${path} ${res.status}`);
  return (await res.json()) as T;
}

export async function GET() {
  if (!(await getServerSession())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (cached && Date.now() - cached.at < TTL_MS) return NextResponse.json(cached.body);
  try {
    const [page, beats] = await Promise.all([getJson(SLUG), getJson(`heartbeat/${SLUG}`)]);
    const body: SystemStatusBody = { services: foldKuma(page as never, beats as never), fetchedAt: new Date().toISOString() };
    cached = { at: Date.now(), body };
    return NextResponse.json(body);
  } catch (error) {
    console.error('[system-status]', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'unavailable' }, { status: 502 });
  }
}
