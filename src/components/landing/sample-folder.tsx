import Link from "next/link";
import { ArrowUpRight, FileText, Table2 } from "lucide-react";
import { FileKindIcon } from "@/components/files/file-kind-icon";
import { measurements, resultFile, sampleFile } from "./demos/sample-data";
import styles from "./sample-folder.module.css";

export function SampleFolder({ kind }: { kind: "source" | "result" }) {
  const source = kind === "source";
  const name = source ? sampleFile : resultFile;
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
            <span>A</span><span>B</span><span>C</span><span>F</span>
            {measurements.map(row => <span className={styles.row} key={row.row}><span>{row.a}</span><span>{row.b}</span><span>{row.c}</span><span>{row.f}</span></span>)}
          </span>
        ) : (
          <span className={styles.outline}><strong>实验报告</strong><span>真值表与最小项</span><span>卡诺图化简</span><span>门电路与 Verilog</span></span>
        )}
      </span>
      <span className={styles.front}><span>{source ? <Table2/> : <FileText/>}{label}</span><ArrowUpRight/></span>
    </Link>
  );
}
