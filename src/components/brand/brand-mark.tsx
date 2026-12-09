import Image from "next/image";

export function BrandMark({ size }: { size: number }) {
  return (
    <>
      <Image src="/LumenLab-mark-light.png" alt="" width={size} height={size} fetchPriority="high" className="dark:hidden" />
      <Image src="/LumenLab-mark-dark.png" alt="" width={size} height={size} fetchPriority="high" className="hidden dark:block" />
    </>
  );
}
