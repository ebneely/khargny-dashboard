import { redirect } from 'next/navigation';

/** Moods is a sub-tab of Algorithm now (owner 2026-11-30, BUGS row 61): old links land on it. */
export default function Page() { redirect('/dashboard/algorithm/moods'); }
