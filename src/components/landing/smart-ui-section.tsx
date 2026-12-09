import { CmosPowerDemo } from "@/components/intelligent-ui/cmos-power-demo";
import { FeatureModalTrigger } from "./feature-details";
import styles from "./scenario-stack.module.css";

export function SmartUiSection() {
  return (
    <article id="smart-ui" className={styles.lab}>
      <div className={styles.labHeading}>
        <h3>交互图示</h3>
        <FeatureModalTrigger feature="visual" label="了解交互图示" />
      </div>
      <p className={styles.question}>把时钟频率从 4 MHz 调到 8 MHz，动态功耗会怎么变？</p>
      <div className={styles.instrument}><CmosPowerDemo /></div>
    </article>
  );
}
