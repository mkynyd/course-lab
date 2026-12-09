import Link from "next/link";
import { ArrowUpRight, FileText, Table2 } from "lucide-react";
import { FileKindIcon } from "@/components/files/file-kind-icon";
import { measurements, sampleFile } from "./demos/photoelectric-data";
import styles from "./sample-folder.module.css";

export function SampleFolder({ kind }: { kind: "source" | "result" }) {
  const source = kind === "source";
  const name = source ? sampleFile : "光电效应实验复习提纲.md";
  const label = source ? "项目资料" : "项目成果";

  return (
    <Link
      href={`/home?example=${kind}#features`}
      aria-label={`打开${label}示例：${name}`}
      className={`${styles.folder} ${source ? styles.blue : styles.mint}`}
    >
      <span className={styles.back} aria-hidden="true" />
      <span className={styles.leaf} aria-hidden="true" />
      <span className={styles.paper} aria-hidden="true">
        <span className={styles.file}><FileKindIcon mimeType={source ? "text/csv" : "text/markdown"} originalName={name}/><span className={styles.fullName}>{name}</span><span className={styles.extension}>{source ? "CSV" : "Markdown"}</span></span>
        {source ? (
          <span className={styles.sheet}>
            <span>频率 / 10¹⁴ Hz</span><span>遏止电压 / V</span>
            {measurements.map(row => <span className={styles.row} key={row.row}><span>{row.frequency}</span><span>{row.voltage}</span></span>)}
          </span>
        ) : (
          <span className={styles.outline}><strong>实验复习提纲</strong><span>测量数据与误差</span><span>截止频率的估算</span></span>
        )}
      </span>
      <span className={styles.front}><span>{source ? <Table2/> : <FileText/>}{label}</span><ArrowUpRight/></span>
    </Link>
  );
}
