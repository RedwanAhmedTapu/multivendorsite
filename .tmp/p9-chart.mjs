import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const file = resolve("src/components/admin-payouts/stitch/screens/Overview.tsx");
let s = readFileSync(file, "utf8");

const startAnchor = '<div className="h-60 w-full flex items-end justify-between gap-2 px-1" >';
const endAnchor = '<div className="mt-space-md py-space-xs px-space-md rounded-lg bg-surface-container-low/70';

const start = s.indexOf(startAnchor);
const end = s.indexOf(endAnchor);
if (start < 0 || end < 0 || end < start) throw new Error("anchors not found");

const replacement = `<div className="h-60 w-full flex items-end justify-between gap-2 px-1" >
{months.length === 0 ? (
<div className="w-full h-full flex items-center justify-center font-body-sm text-body-sm text-secondary" >No disbursements recorded yet</div>
) : months.map((m, i) => {
const value = Number(m.paid);
const pct = 12 + Math.round((value / maxPaid) * 68);
const last = i === months.length - 1;
return (
<div key={m.month} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end" >
<div className="text-[10px] font-code-sm text-secondary opacity-0 group-hover:opacity-100 transition-opacity" >{money(value)}</div>
<div className="w-full max-w-[34px] rounded-t flex flex-col justify-end overflow-hidden bg-surface-container-low" style={{ height: \`\${pct}%\` }} >
<div className="w-full bg-primary rounded-t h-full" >
</div>
</div>
<span className={last ? "font-code-sm text-code-sm text-primary font-semibold" : "font-code-sm text-code-sm text-secondary"} >{monthLabel(m.month)}</span>
</div>
);
})}

<div className="flex-1 flex flex-col items-center gap-2 group h-full justify-end" >
<div className="text-[10px] font-code-sm text-secondary opacity-0 group-hover:opacity-100 transition-opacity" >Forecast • Not enabled</div>
<div className="w-full max-w-[34px] rounded-t flex flex-col justify-end items-center bg-surface-container-high/60 h-28 border-t-2 border-dashed border-primary/40" >
<span className="material-symbols-outlined text-secondary text-[14px] mb-1" >block</span>
</div>
<span className="font-code-sm text-code-sm text-secondary" >Forecast</span>
</div>
</div>
</div>

`;

s = s.slice(0, start) + replacement + s.slice(end);
writeFileSync(file, s, "utf8");
console.log("chart block replaced; bytes:", s.length);
