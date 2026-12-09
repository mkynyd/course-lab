import type { Metadata } from "next";
import { LandingSurface } from "@/components/landing/landing-surface";
import { auth } from "@/lib/auth";
import { BlurPreview } from "./blur-preview";

export const metadata: Metadata = {
  title: "首页背景模糊预览",
  robots: { index: false, follow: false },
};

export default async function HomeBlurDemo() {
  const session = await auth();
  return (
    <BlurPreview>
      <LandingSurface signedIn={Boolean(session?.user?.id)} />
    </BlurPreview>
  );
}
