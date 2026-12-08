import { formatSAR } from "@/lib/format";

export function Price({ halalas, className }: { halalas: number; className?: string }) {
  return (
    <span className={className} dir="ltr" style={{ unicodeBidi: "isolate", whiteSpace: "nowrap" }}>
      {formatSAR(halalas)}
    </span>
  );
}
