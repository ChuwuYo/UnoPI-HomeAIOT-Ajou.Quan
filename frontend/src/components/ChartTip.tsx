/** 深色自绘 tooltip：不跟 shadcn 浅色样式打架，黑底白字随鼠标。 */
export interface TipEntry {
	dataKey?: string | number;
	name?: React.ReactNode;
	value?: string | number | (string | number)[];
	color?: string;
}

export function DarkTip({
	active,
	payload,
	label,
	formatLabel,
}: {
	active?: boolean;
	payload?: TipEntry[];
	label?: string | number;
	formatLabel: (v: string | number | undefined) => string;
}) {
	if (!active || !payload?.length) return null;
	return (
		<div className="rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 shadow-xl">
			<p className="mb-1.5 font-mono text-2xs tabular-nums text-zinc-400">
				{formatLabel(label)}
			</p>
			<div className="space-y-1">
				{payload.map((p) => (
					<p
						key={String(p.dataKey)}
						className="flex items-center gap-2 text-xs text-zinc-100"
					>
						<span
							className="size-2 shrink-0 rounded-sm"
							style={{ background: colorFor(p.dataKey, p.color) }}
						/>
						<span>{p.name}</span>
						<span className="ml-3 font-mono tabular-nums">
							{formatValue(p.dataKey, p.value)}
						</span>
					</p>
				))}
			</div>
		</div>
	);
}

/** 渐变填充下 payload 颜色是 url(#…)，色点按 dataKey 回退到系列色。 */
function colorFor(
	dataKey: string | number | undefined,
	color: string | undefined,
): string {
	if (color != null && !color.startsWith("url(")) return color;
	if (dataKey === "temp") return "#10b981";
	if (dataKey === "hum") return "#38bdf8";
	if (dataKey === "light") return "#f59e0b";
	return "#a1a1aa";
}

function formatValue(
	dataKey: string | number | undefined,
	value: string | number | (string | number)[] | undefined,
): string {
	const v = Array.isArray(value) ? value[0] : value;
	if (typeof v !== "number") return String(v ?? "--");
	if (dataKey === "temp") return `${v.toFixed(1)}°C`;
	if (dataKey === "hum") return `${v.toFixed(1)}%`;
	return String(v);
}
