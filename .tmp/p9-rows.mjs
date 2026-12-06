import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const file = resolve("src/components/admin-payouts/stitch/screens/Overview.tsx");
let s = readFileSync(file, "utf8");

const startAnchor = '<tbody className="divide-y divide-surface-container-low font-body-md text-body-md text-on-surface" >';
const endAnchor = "</tbody>";

const start = s.indexOf(startAnchor);
const end = s.indexOf(endAnchor, start);
if (start < 0 || end < 0) throw new Error("anchors not found");

const rows = `
{filtered.length === 0 ? (
<tr >
<td className="py-6 px-space-lg font-body-sm text-body-sm text-secondary" colSpan={6} >No vendors are due for payout right now.</td>
</tr>
) : filtered.map((r, i) => {
const ready = r.eligibility.payable && Number(r.eligibility.amount) > 0;
const tone = AVATAR[i % AVATAR.length] ?? "bg-primary/10 text-primary";
return (
<tr key={r.vendorId} className="hover:bg-surface-container-low/40 transition-colors" >
<td className="py-3.5 px-space-lg" >
<div className="flex items-center gap-space-sm" >
<div className={\`w-8 h-8 rounded-lg flex items-center justify-center font-label-md text-label-md font-bold \${tone}\`} >{initials(r.storeName)}</div>
<div >
<div className="font-label-lg text-label-lg font-semibold text-on-surface" >{r.storeName}</div>
<div className={ready ? "font-code-sm text-code-sm text-secondary" : "font-code-sm text-code-sm text-error font-medium"} >#{r.vendorId.slice(0, 8)} • Marketplace</div>
</div>
</div>
</td>
<td className="py-3.5 px-space-md" >
<div className="flex items-center gap-2" >
<span className="material-symbols-outlined text-[18px] text-secondary" >account_balance</span>
<div >
<div className="font-label-md text-label-md font-medium text-secondary inline-flex items-center gap-1" ><span className="material-symbols-outlined text-[14px]" >block</span> Not enabled</div>
<div className="font-code-sm text-code-sm text-secondary" >No payout provider connected</div>
</div>
</div>
</td>
<td className="py-3.5 px-space-md text-right font-code-sm text-code-sm font-medium text-secondary" >Not enabled</td>
<td className="py-3.5 px-space-md text-right font-headline-sm text-headline-sm font-bold text-on-surface" >{money(r.eligibility.amount)}</td>
<td className="py-3.5 px-space-md text-center" >
{ready ? (
<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-label-sm text-label-sm font-semibold" >
<span className="w-1.5 h-1.5 rounded-full bg-emerald-500" >
</span> Ready
              </span>
) : (
<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm font-semibold" >
<span className="w-1.5 h-1.5 rounded-full bg-error" >
</span> {reasonLabel(r.eligibility.reasons)}
              </span>
)}
</td>
<td className="py-3.5 px-space-lg text-right" >
<div className="flex items-center justify-end gap-2" >
<Link className="px-2.5 py-1 rounded bg-primary hover:bg-primary-container text-on-primary font-label-sm text-label-sm font-semibold transition-colors" href="/admin-dashboard/payouts?tab=pending" >
                  Approve
                </Link>
<Link className="p-1 rounded text-secondary hover:text-on-surface hover:bg-surface-container transition-colors" href="/admin-dashboard/payouts?tab=pending" >
<span className="material-symbols-outlined text-[18px]" >more_vert</span>
</Link>
</div>
</td>
</tr>
);
})}
`;

s = s.slice(0, start + startAnchor.length) + rows + s.slice(end);
writeFileSync(file, s, "utf8");
console.log("tbody replaced; bytes:", s.length);
