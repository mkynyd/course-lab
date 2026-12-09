import { useId } from "react";
import { FileSpreadsheet } from "lucide-react";
import { measurements, sampleFile } from "./demos/photoelectric-data";
import styles from "./folio.module.css";

/** A spectral plate and the three readings used by the interactive project below. */
export function OpticsPlate() {
  const id = useId().replace(/:/g, "");
  const reading = measurements[measurements.length - 1];
  const fill = (name: string) => `url(#${id}-${name})`;
  return (
    <figure className={styles.plate} aria-label="光学实验示例，棱镜色散示意与光电效应测量记录">
      <div className={styles.glassPlate}>
        <div className={styles.instrumentLabel}><span>OPTICS LAB</span><span>光谱图版</span></div>
        <svg className={styles.prism} viewBox="0 0 620 370" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id={id + "-face"} x1="0" y1="0" x2="1" y2="0.9" gradientUnits="objectBoundingBox">
              <stop stopColor="#cfefff" stopOpacity=".75"/><stop offset=".38" stopColor="#879fd2" stopOpacity=".25"/><stop offset=".8" stopColor="#5474aa" stopOpacity=".28"/><stop offset="1" stopColor="white" stopOpacity=".65"/>
            </linearGradient>
            <linearGradient id={id + "-side"} x2="0.75" y2="1">
              <stop stopColor="#e5ffff" stopOpacity=".8"/><stop offset=".6" stopColor="#729dbf" stopOpacity=".2"/><stop offset="1" stopColor="#bedfff" stopOpacity=".7"/>
            </linearGradient>
            <filter id={id + "-bloom"} x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="7"/></filter>
            <g id={id + "-rays"}>
              {["#ffae8b","#ffdba3","#f8f4af","#9cead2","#72d5f6","#90adff","#b3a2fa"].map((color, i) =>
                <path key={color} d={`M335 ${165+i*1.1} L665 ${181+i*12} L665 ${195+i*12} Z`} fill={color} />
              )}
            </g>
          </defs>
          <path d="M0 223L219 170" stroke="#c4eaff" strokeWidth="10" filter={fill("bloom")}/>
          <path d="M0 223L219 170" stroke="#edfaff" strokeWidth="2.8"/>
          <use href={`#${id}-rays`} filter={fill("bloom")} opacity=".78"/>
          <path d="M159 266L267 64L397 263Z" fill={fill("face")} stroke="#c7e9ff" strokeWidth="1.6"/>
          <path d="M267 64L302 53L429 248L397 263Z" fill={fill("side")} stroke="#c7e9ff" strokeWidth="1.2"/>
          <path d="M159 266L197 248L429 248L397 263Z" fill="#bbdcff" fillOpacity=".19" stroke="#c7e9ff" strokeOpacity=".55"/>
          <path d="M219 170L335 165L337 173Z" fill="#fff9ec" opacity=".82"/>
          <use href={`#${id}-rays`} opacity=".94"/>
        </svg>
        <div className={styles.plateCaption}><span>图 A</span> 棱镜色散</div>
      </div>
      <figcaption className={styles.readings}>
        <span className={styles.fileName}><FileSpreadsheet size={15}/>{sampleFile}</span>
        <span className={styles.measurements}><span>频率 <b>{reading.frequency}</b> × 10¹⁴ Hz</span><span>遏止电压 <b>{reading.voltage}</b> V</span></span>
      </figcaption>
    </figure>
  );
}
