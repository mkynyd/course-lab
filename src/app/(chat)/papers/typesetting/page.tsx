import { PaperTypesetting } from "@/components/paper/paper-typesetting";

export default async function PaperTypesettingPage({ searchParams }: { searchParams: Promise<{ variant?: string; school?: string }> }) {
  const { variant, school } = await searchParams;
  return <PaperTypesetting initialVariant={variant} initialSchool={school} />;
}
