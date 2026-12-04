import Link from "next/link";
import { SmartUiDemo } from "./demos/smart-ui-demo";

export function SmartUiSection() {
  return (
    <section id="smart-ui" className="mx-auto grid max-w-7xl scroll-mt-20 items-center gap-6 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">改一个条件，看看结果怎么变</h2>
        <p className="mt-3 max-w-md text-[15px] leading-7 text-[var(--color-text-secondary)]">从实验数据里找到答案，再用交互图示验证变量之间的关系。</p>
        <Link href="/docs/guides/intelligent-ui" className="mt-4 inline-flex py-2 text-sm font-medium text-[var(--color-accent)]">查看智能界面文档 →</Link>
      </div>
      <div className="min-w-0 overflow-hidden rounded-[22px] bg-[var(--color-panel)]">
        <SmartUiDemo />
      </div>
    </section>
  );
}
