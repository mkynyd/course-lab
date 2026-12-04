import { LandingSurface } from "@/components/landing/landing-surface";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth();
  return <LandingSurface signedIn={Boolean(session?.user?.id)} />;
}
