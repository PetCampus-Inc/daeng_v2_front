import { redirect } from 'next/navigation';

import { route } from '@shared/constants/route';

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const keyword = Array.isArray(q) ? q[0] : q;
  redirect(keyword ? `${route.owner.news.root}?q=${encodeURIComponent(keyword)}` : route.owner.news.root);
}
