import { featureDetails } from "./feature-data";
import { FeatureModalTrigger } from "./feature-details";
import { SmartUiDemo } from "./demos/smart-ui-demo";

export function SmartUiSection() {
  return (
    <section id="smart-ui" className="mx-auto grid max-w-7xl scroll-mt-20 items-center gap-6 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      <div>
        <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">交互图示</h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-[var(--color-text-secondary)] sm:text-base sm:leading-7">
          {featureDetails.visual.description}
        </p>
        <FeatureModalTrigger feature="visual" label="了解交互图示" className="-ml-3 mt-3" />
      </div>
      <div className="min-w-0 overflow-hidden rounded-[22px] bg-[var(--color-panel)]">
        <SmartUiDemo />
      </div>
    </section>
  );
}