// The backend's System probe reads this. Static: the answer is baked with the build,
// the same version the top bar's VersionTag shows.
export const dynamic = 'force-static';

export async function GET() {
  return Response.json({ version: process.env.NEXT_PUBLIC_DASHBOARD_VERSION, builtAt: process.env.NEXT_PUBLIC_DASHBOARD_BUILT_AT });
}
