import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

/** / mengarahkan ke tautan QR (atau admin bila token belum diatur). */
export default function Home() {
  const token = process.env.EVENT_TOKEN;
  if (token) redirect(`/p/${token}`);
  redirect('/admin');
}
