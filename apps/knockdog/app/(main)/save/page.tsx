import { SaveMainPage } from '@views/save-main-page';

export default async function Page({ searchParams }: { searchParams: Promise<{ compare?: string }> }) {
  const { compare } = await searchParams;
  return <SaveMainPage compareRequested={compare === '1'} />;
}
