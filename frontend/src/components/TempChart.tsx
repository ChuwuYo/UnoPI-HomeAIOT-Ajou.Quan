import { useState } from "react";
import {
	Area,
	AreaChart,
	CartesianGrid,
	ReferenceLine,
	XAxis,
	type XAxisTickContentProps,
	YAxis,
} from "recharts";
import { DarkTip } from "@/components/ChartTip";
import { Segmented } from "@/components/Segmented";
import { Card, CardContent } from "@/components/ui/card";
import {
	type ChartConfig,
	ChartContainer,
	ChartLegend,
	ChartTooltip,
} from "@/components/ui/chart";
import type { TempPoint } from "@/lib/api";
import { useConfig } from "@/lib/api";

export interface LegendItem {
	label: string;
	color: string;
	dash?: boolean;
}

/** 自绘图例：线型与图中一致，不止色块。 */
export function LineLegend({ items }: { items: LegendItem[] }) {
	return (
		<div className="flex items-center justify-center gap-5 pt-1 text-2xs text-zinc-400">
			{items.map((item) => (
				<span key={item.label} className="flex items-center gap-1.5">
					<svg width="28" height="6" aria-hidden="true">
						<line
							x1="0"
							y1="3"
							x2="28"
							y2="3"
							stroke={item.color}
							strokeWidth="2"
							strokeDasharray={item.dash ? "6 4" : undefined}
						/>
					</svg>
					{item.label}
				</span>
			))}
		</div>
	);
}

const config = {
	temp: { label: "温度 °C", color: "#10b981" },
	hum: { label: "湿度 %", color: "#38bdf8" },
} satisfies ChartConfig;

const lightConfig = {
	light: { label: "光照 AO", color: "#f59e0b" },
} satisfies ChartConfig;

function lerp(a: number | null, b: number | null, u: number): number | null {
	if (a == null || b == null) return null;
	return a + (b - a) * u;
}

/** 线始终贴住窗口左右边。只裁点的话，10 秒采样滑出左边界后，线头会缩进再跳。 */
function clipToWindow(
	points: TempPoint[],
	from: number,
	now: number,
): TempPoint[] {
	const sorted = [...points].sort((a, b) => a.t - b.t);
	let prev: TempPoint | undefined;
	const inside: TempPoint[] = [];
	for (const p of sorted) {
		if (p.t < from) prev = p;
		else if (p.t <= now) inside.push(p);
	}
	const first = inside[0];
	const out: TempPoint[] = [];
	if (prev && first && first.t > from) {
		const u = (from - prev.t) / (first.t - prev.t);
		out.push({
			t: from,
			temp: lerp(prev.temp, first.temp, u),
			hum: lerp(prev.hum, first.hum, u),
			light: lerp(prev.light, first.light, u),
		});
	} else if (first && first.t > from) {
		out.push({
			t: from,
			temp: first.temp,
			hum: first.hum,
			light: first.light,
		});
	}
	out.push(...inside);
	const last = out[out.length - 1];
	if (last && last.t < now) {
		out.push({
			t: now,
			temp: last.temp,
			hum: last.hum,
			light: last.light,
		});
	}
	return out;
}

function timeTick(v: number): string {
	return new Date(v).toLocaleTimeString("zh-CN", { hour12: false });
}

const WINDOW_MS = 10 * 60 * 1000;
const TICK_STEPS = 5;

/** 刻度锁在窗口上（0/2/4/6/8/10 分钟），不锁整点。
 * 整点会在轴上滑动；相对刻度位置不变，标签每秒一起加 1，曲线往左滑。 */
function windowAxis(now: number): {
	domain: [number, number];
	ticks: number[];
} {
	const from = now - WINDOW_MS;
	const ticks = Array.from(
		{ length: TICK_STEPS + 1 },
		(_, i) => from + (WINDOW_MS * i) / TICK_STEPS,
	);
	return { domain: [from, now], ticks };
}

function WindowTick({
	x,
	y,
	payload,
	index,
	visibleTicksCount,
}: XAxisTickContentProps) {
	const value = Number(payload?.value);
	if (!Number.isFinite(value)) return <g />;
	const anchor =
		index === 0 ? "start" : index === visibleTicksCount - 1 ? "end" : "middle";
	return (
		<text x={x} y={y} dy={14} textAnchor={anchor} fill="#71717a" fontSize={11}>
			{timeTick(value)}
		</text>
	);
}

function TimeWindowAxis({ now }: { now: number }) {
	const axis = windowAxis(now);
	return (
		<XAxis
			dataKey="t"
			type="number"
			scale="linear"
			niceTicks="none"
			domain={axis.domain}
			ticks={axis.ticks}
			interval={0}
			allowDataOverflow
			padding={{ left: 0, right: 0 }}
			tickLine={false}
			axisLine={false}
			tick={WindowTick}
		/>
	);
}

export function TempChart({
	points,
	now,
}: {
	points: TempPoint[];
	now: number;
}) {
	const [mode, setMode] = useState<"th" | "light">("th");
	const axis = Number.isFinite(now) ? windowAxis(now) : null;
	const shown = axis
		? clipToWindow(points, axis.domain[0], axis.domain[1])
		: points;
	return (
		<Card className="t-panel-dark overflow-hidden rounded-3xl border border-white/10 bg-zinc-900 text-zinc-50">
			<CardContent className="p-6">
				<div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<h2 className="text-base font-medium tracking-tight">
							{mode === "th" ? "温湿度曲线" : "光照曲线"}
						</h2>
						<p className="mt-1 font-mono text-xs tabular-nums text-zinc-500">
							最近 10 分钟 · 共 {shown.length} 点 · 库内每点 10 秒，右端每点 1
							秒
						</p>
					</div>
					<Segmented
						variant="dark"
						size="sm"
						ariaLabel="曲线类型"
						value={mode}
						onChange={setMode}
						options={[
							{ value: "th", label: "温湿度" },
							{ value: "light", label: "光照" },
						]}
					/>
				</div>
				{mode === "th" ? (
					<THChart points={shown} now={now} />
				) : (
					<LightChart points={shown} now={now} />
				)}
			</CardContent>
		</Card>
	);
}

/** 线下渐隐填充：48%→0，和 shadcn area-gradient 同配方。 */
function AreaDefs({ id, color }: { id: string; color: string }) {
	return (
		<defs>
			<linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
				<stop offset="0%" stopColor={color} stopOpacity={0.48} />
				<stop offset="100%" stopColor={color} stopOpacity={0} />
			</linearGradient>
		</defs>
	);
}

function THChart({ points, now }: { points: TempPoint[]; now: number }) {
	return (
		<ChartContainer config={config} className="h-96 w-full">
			<AreaChart
				data={points}
				margin={{ left: 0, right: 8, top: 4, bottom: 0 }}
			>
				<AreaDefs id="grad-temp" color="#10b981" />
				<AreaDefs id="grad-hum" color="#38bdf8" />
				<CartesianGrid
					stroke="#27272a"
					strokeDasharray="2 4"
					vertical={false}
				/>
				<TimeWindowAxis now={now} />
				<YAxis
					yAxisId="temp"
					tickLine={false}
					axisLine={false}
					width={46}
					tick={{ fill: "#34d399", fontSize: 11 }}
					domain={[0, 50]}
					ticks={[0, 10, 20, 30, 40, 50]}
				/>
				<YAxis
					yAxisId="hum"
					orientation="right"
					tickLine={false}
					axisLine={false}
					width={46}
					tick={{ fill: "#38bdf8", fontSize: 11 }}
					domain={[0, 100]}
					ticks={[0, 20, 40, 60, 80, 100]}
				/>
				<ChartTooltip
					cursor={{ stroke: "#52525b" }}
					content={
						<DarkTip
							formatLabel={(v) =>
								typeof v === "number"
									? new Date(v).toLocaleTimeString("zh-CN", {
											hour12: false,
										})
									: String(v ?? "")
							}
						/>
					}
				/>
				<ChartLegend
					content={
						<LineLegend
							items={[
								{ label: "温度 °C", color: "#10b981" },
								{ label: "湿度 %", color: "#38bdf8", dash: true },
							]}
						/>
					}
				/>
				<Area
					yAxisId="temp"
					type="monotone"
					dataKey="temp"
					name="温度 °C"
					stroke="var(--color-temp)"
					strokeWidth={2}
					fill="url(#grad-temp)"
					dot={false}
					isAnimationActive={false}
					connectNulls
				/>
				<Area
					yAxisId="hum"
					type="monotone"
					dataKey="hum"
					name="湿度 %"
					stroke="var(--color-hum)"
					strokeWidth={2}
					strokeDasharray="6 4"
					fill="url(#grad-hum)"
					dot={false}
					isAnimationActive={false}
					connectNulls
				/>
			</AreaChart>
		</ChartContainer>
	);
}

function LightChart({ points, now }: { points: TempPoint[]; now: number }) {
	const { data: cfg } = useConfig();
	const thr = cfg?.lightThr ?? 790;
	return (
		<ChartContainer config={lightConfig} className="h-96 w-full">
			<AreaChart
				data={points}
				margin={{ left: 0, right: 8, top: 4, bottom: 0 }}
			>
				<AreaDefs id="grad-light" color="#f59e0b" />
				<CartesianGrid
					stroke="#27272a"
					strokeDasharray="2 4"
					vertical={false}
				/>
				<TimeWindowAxis now={now} />
				<YAxis
					tickLine={false}
					axisLine={false}
					width={46}
					tick={{ fill: "#f59e0b", fontSize: 11 }}
					domain={[0, 1023]}
				/>
				<ChartTooltip
					cursor={{ stroke: "#52525b" }}
					content={
						<DarkTip
							formatLabel={(v) =>
								typeof v === "number" ? timeTick(v) : String(v ?? "")
							}
						/>
					}
				/>
				<ChartLegend
					content={
						<LineLegend items={[{ label: "光照 AO", color: "#f59e0b" }]} />
					}
				/>
				<ReferenceLine
					y={thr}
					stroke="#ef4444"
					strokeDasharray="5 4"
					label={{
						value: `阈值 ${thr}`,
						fill: "#ef4444",
						fontSize: 11,
						position: "insideTopRight",
					}}
				/>
				<Area
					type="monotone"
					dataKey="light"
					name="光照 AO"
					stroke="var(--color-light)"
					strokeWidth={2}
					fill="url(#grad-light)"
					dot={false}
					isAnimationActive={false}
					connectNulls
				/>
			</AreaChart>
		</ChartContainer>
	);
}
