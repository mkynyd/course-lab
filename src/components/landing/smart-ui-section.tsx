import { OhmLabDemo } from "@/components/intelligent-ui/ohm-lab-demo";
import { FeatureModalTrigger } from "./feature-details";
import styles from "./scenario-stack.module.css";

export function SmartUiSection() {
  return (
    <article id="smart-ui" className={styles.lab}>
      <div className={styles.labHeading}>
        <h3>交互图示</h3>
        <FeatureModalTrigger feature="visual" label="了解交互图示" />
      </div>
      <p className={styles.question}>把电阻从 4 Ω 调到 10 Ω，电流与功率会怎么变？</p>
      <div className={styles.instrument}><OhmLabDemo /></div>
    </article>
  );
}
