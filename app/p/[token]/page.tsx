import { notFound } from 'next/navigation';
import Flow from '@/components/Flow';

/**
 * Halaman statis: hanya token dari EVENT_TOKEN yang di-generate saat build.
 * Token lain -> 404 (dynamicParams = false).
 */
export const dynamicParams = false;

const TOKEN = process.env.EVENT_TOKEN;

if (!TOKEN) {
  throw new Error(
    'Build gagal: EVENT_TOKEN belum diatur. Set EVENT_TOKEN (token tautan QR) di ' +
      'Environment Variables sebelum build, mis. di Vercel atau di .env.local saat pengembangan.'
  );
}

export function generateStaticParams(): Array<{ token: string }> {
  if (!TOKEN) {
    throw new Error(
      'Build gagal: EVENT_TOKEN belum diatur. Set EVENT_TOKEN (token tautan QR) di ' +
        'Environment Variables sebelum build, mis. di Vercel atau di .env.local saat pengembangan.'
    );
  }
  return [{ token: TOKEN }];
}

export default async function ParticipantPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (token !== TOKEN) notFound();
  return <Flow token={token} />;
}
