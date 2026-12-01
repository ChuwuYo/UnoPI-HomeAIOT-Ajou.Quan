import NumberFlow from "@number-flow/react";
import { Database, WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { DarkTip } from "@/components/ChartTip";
import { Segmented } from "@/components/Segmented";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	type ChartConfig,
	ChartContainer,
	ChartLegend,
	ChartLegendContent,
	ChartTooltip,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { ViewHeader } from "@/components/ViewHeader";
import {
	prefetchHistory,
	useConfig,
	useDays,
	useDeviceState,
	useHistoryRange,
} from "@/lib/api";

/** 范围档与 DESIGN.md 一致：1h / 6h / 24h，默认 6h。 */
const RANGES = [
	{ hours: 1, label: "1 小时" },
	{ hours: 6, label: "6 小时" },
	{ hours: 24, label: "24 小时" },
];

const config = {
	temp: { label: "温度 °C", color: "#10b981" },
	hum: { label: "湿度 %", color: "#38bdf8" },
	light: { label: "光照 AO", color: "#f59e0b" },
} satisfies ChartConfig;

function fmtAxis(ms: number, withDate: boolean): string {
	const d = new Date(ms);
	const time = d.toLocaleTimeString("zh-CN", {
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	});
	return withDate ? `${d.getMonth() + 1}/${d.getDate()} ${time}` : time;
}

/** 每日温度区间条：全局量程内的 min–max 段 + 均温刻线（表内微图，代替三列重复数字）。 */
function RangeBar({
	min,
	max,
	avg,
	base,
	span,
}: {
	min: number | null;
	max: number | null;
	avg: number | null;
	base: number;
	span: number;
}) {
	if (min == null || max == null) {
		return <div className="h-1.5 w-full rounded-full bg-zinc-950/[0.05]" />;
	}
	return (
		<div className="relative h-1.5 w-full rounded-full bg-zinc-950/[0.05]">
			<div
				className="absolute inset-y-0 rounded-full bg-live"
				style={{
					left: `${((min - base) / span) * 100}%`,
					width: `${Math.max(((max - min) / span) * 100, 1.5)}%`,
				}}
			/>
			{avg != null && (
				<div
					className="absolute inset-y-0 w-px bg-white/90"
					style={{ left: `${((avg - base) / span) * 100}%` }}
				/>
			)}
		</div>
	);
}

/** 日期列：日期 + 周几（今天特判），比裸日期好扫。 */
function dayLabel(iso: string): string {
	const d = new Date(`${iso}T00:00:00`);
	if (Number.isNaN(d.getTime())) return "";
	if (iso === new Date().toLocaleDateString("sv-SE")) return "今天";
	return d.toLocaleDateString("zh-CN", { weekday: "short" });
}

/** 滚动数字（跟总览卡同款 NumberFlow），null 显示 --。 */
function NF({
	value,
	digits = 1,
	suffix = "",
}: {
	value: number | null;
	digits?: number;
	suffix?: string;
}) {
	if (value == null) return <span>--</span>;
	return (
		<span className="[transform-style:flat]">
			<NumberFlow
				value={value}
				isolate
				willChange
				className="tabular-nums"
				spinTiming={{ duration: 450, easing: "ease-out" }}
				transformTiming={{ duration: 450, easing: "ease-out" }}
				format={{
					minimumFractionDigits: digits,
					maximumFractionDigits: digits,
				}}
			/>
			{suffix !== "" && <span>{suffix}</span>}
		</span>
	);
}

function Stat({
	label,
	value,
	sub,
}: {
	label: string;
	value: React.ReactNode;
	sub: string;
}) {
	return (
		<Card className="rounded-3xl">
			<CardHeader>
				<CardTitle className="text-sm font-medium text-zinc-500">
					{label}
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="text-3xl font-semibold tracking-tight text-ink tabular-nums">
					{value}
				</div>
				<p className="mt-1 font-mono text-xs tabular-nums text-zinc-500">
					{sub}
				</p>
			</CardContent>
		</Card>
	);
}

export function History() {
	const [hours, setHours] = useState(6);
	const [day, setDay] = useState("");
	const [mode, setMode] = useState<"th" | "light">("th");
	const { data, isLoading } = useHistoryRange(hours, day || undefined);
	const { data: live } = useDeviceState();
	const online = live?.ok === true;
	const { data: days } = useDays();
	const { data: cfg } = useConfig();
	const points = data ?? [];

	if (isLoading && points.length === 0) {
		return (
			<motion.div
				initial={{ opacity: 0 }}
				animate={{ opacity: 1 }}
				exit={{ opacity: 0 }}
				transition={{ duration: 0.25 }}
				className="space-y-4"
			>
				<Skeleton className="h-24 rounded-3xl" />
				<Skeleton className="h-80 rounded-3xl" />
			</motion.div>
		);
	}

	const hasData = points.length >= 2;
	const temps = points.map((p) => p.temp).filter((v) => v != null);
	const hums = points.map((p) => p.hum).filter((v) => v != null);
	const tMax = temps.length ? Math.max(...temps) : null;
	const tMin = temps.length ? Math.min(...temps) : null;
	const tAvg = temps.length
		? temps.reduce((s, v) => s + v, 0) / temps.length
		: null;
	const hMax = hums.length ? Math.max(...hums) : null;
	const hMin = hums.length ? Math.min(...hums) : null;
	// 超限点：按当前阈值现算（阈值会改，旧数据只做参考，不落库）
	const tempHi = cfg?.tempHi ?? 30;
	const humHi = cfg?.humHi ?? 80;
	const tOver = temps.filter((v) => v > tempHi).length;
	const hOver = hums.filter((v) => v > humHi).length;
	const spanMin =
		points.length < 2
			? 0
			: Math.max(
					1,
					Math.round((points[points.length - 1].t - points[0].t) / 60000),
				);

	// 自适应分桶：按跨度选最小档，保证柱子 ≤48 根（10分/30分/1时/3时/12时）
	const spanMs =
		points.length < 2 ? 0 : points[points.length - 1].t - points[0].t;
	const bucketMs =
		[10, 30, 60, 180, 720].map((m) => m * 60e3).find((b) => spanMs / b <= 48) ??
		12 * 3600e3;
	const bucketLabel =
		bucketMs >= 3600e3
			? `每 ${bucketMs / 3600e3} 小时均值`
			: `每 ${bucketMs / 60e3} 分钟均值`;
	const buckets = new Map<number, { t: number[]; h: number[]; l: number[] }>();
	for (const p of points) {
		const key = Math.floor(p.t / bucketMs) * bucketMs;
		let b = buckets.get(key);
		if (!b) {
			b = { t: [], h: [], l: [] };
			buckets.set(key, b);
		}
		if (p.temp != null) b.t.push(p.temp);
		if (p.hum != null) b.h.push(p.hum);
		if (p.light != null) b.l.push(p.light);
	}
	// 每日汇总表：区间条共用一条全局量程，各行长度才可横向比较（留 1°C 余量防贴边）
	const rows = days ?? [];
	const dayTemps = rows.flatMap((d) =>
		[d.tMin, d.tMax].filter((v): v is number => v != null),
	);
	const tBase = dayTemps.length ? Math.floor(Math.min(...dayTemps) - 1) : 0;
	const tSpan = dayTemps.length
		? Math.max(Math.ceil(Math.max(...dayTemps) + 1) - tBase, 1)
		: 1;

	const bars = [...buckets.entries()]
		.sort((a, b) => a[0] - b[0])
		.map(([key, b]) => ({
			h: fmtAxis(key, day !== "" || hours >= 24),
			temp: b.t.length ? b.t.reduce((s, v) => s + v, 0) / b.t.length : null,
			hum: b.h.length ? b.h.reduce((s, v) => s + v, 0) / b.h.length : null,
			light: b.l.length ? b.l.reduce((s, v) => s + v, 0) / b.l.length : null,
		}));

	return (
		<motion.div
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.25 }}
			className="space-y-4"
		>
			<ViewHeader
				title="历史档案"
				description="backend 每 10s 采样一个点，保留 30 天"
				actions={
					<>
						<input
							type="date"
							aria-label="选择日期"
							value={day}
							onChange={(e) => setDay(e.target.value)}
							className="h-9 rounded-full border border-input bg-white px-3 text-sm text-ink outline-none focus-visible:border-ring"
						/>
						{day !== "" && (
							<button
								type="button"
								onClick={() => setDay("")}
								className="t-press h-9 shrink-0 rounded-full bg-zinc-100 px-3.5 text-sm font-medium text-zinc-600 hover:text-zinc-950"
							>
								× 最近
							</button>
						)}
						<Segmented
							ariaLabel="时间范围"
							value={day === "" ? String(hours) : ""}
							onChange={(v) => {
								setDay("");
								setHours(Number(v));
							}}
							options={RANGES.map((r) => ({
								value: String(r.hours),
								label: r.label,
							}))}
						/>
					</>
				}
			/>
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				<Stat
					label="采样点"
					value={<NF value={points.length} digits={0} />}
					sub={`跨度 ${spanMin} 分钟`}
				/>
				<Stat
					label="温度最高 / 最低"
					value={
						tMax == null || tMin == null ? (
							"--"
						) : (
							<span>
								<NF value={tMax} /> / <NF value={tMin} suffix="°C" />
							</span>
						)
					}
					sub={
						tMax == null || tMin == null
							? "暂无数据"
							: `极差 ${(tMax - tMin).toFixed(1)}°C`
					}
				/>
				<Stat
					label="湿度均值"
					value={
						<NF
							value={
								hums.length
									? hums.reduce((s, v) => s + v, 0) / hums.length
									: null
							}
							suffix="%"
						/>
					}
					sub={`样本 ${hums.length} 点`}
				/>
				<Stat
					label="温度均值"
					value={<NF value={tAvg} suffix="°C" />}
					sub={tAvg == null ? "暂无数据" : `样本 ${temps.length} 点`}
				/>
				<Stat
					label="湿度最高 / 最低"
					value={
						hMax == null || hMin == null ? (
							"--"
						) : (
							<span>
								<NF value={hMax} /> / <NF value={hMin} suffix="%" />
							</span>
						)
					}
					sub={
						hMax == null || hMin == null
							? "暂无数据"
							: `极差 ${(hMax - hMin).toFixed(1)}%`
					}
				/>
				<Stat
					label="超限点"
					value={
						<span>
							<NF value={tOver} digits={0} /> /{" "}
							<NF value={hOver} digits={0} suffix="次" />
						</span>
					}
					sub={`阈值 ${tempHi}°C / ${humHi}%`}
				/>
			</div>
			<Card className="t-panel-dark overflow-hidden rounded-3xl border border-white/10 bg-zinc-900 text-zinc-50">
				<CardContent className="p-6">
					<div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
						<div>
							<h2 className="text-base font-medium tracking-tight">
								{mode === "th" ? bucketLabel : `${bucketLabel} · 光照`}
							</h2>
							<p className="mt-1 font-mono text-xs tabular-nums text-zinc-500">
								{bars.length} 个柱 · {points.length} 个采样点
							</p>
						</div>
						<Segmented
							variant="dark"
							size="sm"
							ariaLabel="历史曲线类型"
							value={mode}
							onChange={setMode}
							options={[
								{ value: "th", label: "温湿度" },
								{ value: "light", label: "光照" },
							]}
						/>
					</div>
					<AnimatePresence mode="wait">
						{hasData ? (
							<motion.div
								key="chart"
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0 }}
								transition={{ duration: 0.25 }}
							>
								<ChartContainer config={config} className="h-80 w-full">
									<BarChart
										data={bars}
										margin={{ left: 0, right: 8, top: 4, bottom: 0 }}
									>
										<defs>
											<linearGradient
												id="hbar-temp"
												x1="0"
												y1="0"
												x2="0"
												y2="1"
											>
												<stop offset="0%" stopColor="#10b981" />
												<stop
													offset="100%"
													stopColor="#10b981"
													stopOpacity={0.55}
												/>
											</linearGradient>
											<linearGradient id="hbar-hum" x1="0" y1="0" x2="0" y2="1">
												<stop offset="0%" stopColor="#38bdf8" />
												<stop
													offset="100%"
													stopColor="#38bdf8"
													stopOpacity={0.55}
												/>
											</linearGradient>
											<linearGradient
												id="hbar-light"
												x1="0"
												y1="0"
												x2="0"
												y2="1"
											>
												<stop offset="0%" stopColor="#f59e0b" />
												<stop
													offset="100%"
													stopColor="#f59e0b"
													stopOpacity={0.55}
												/>
											</linearGradient>
										</defs>
										<CartesianGrid
											stroke="#27272a"
											strokeDasharray="2 4"
											vertical={false}
										/>
										<XAxis
											dataKey="h"
											tickLine={false}
											axisLine={false}
											tick={{ fill: "#71717a", fontSize: 11 }}
										/>
										{mode === "th" ? (
											<>
												<YAxis
													yAxisId="temp"
													orientation="left"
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
											</>
										) : (
											<YAxis
												yAxisId="light"
												tickLine={false}
												axisLine={false}
												width={46}
												tick={{ fill: "#f59e0b", fontSize: 11 }}
												domain={[0, 1023]}
											/>
										)}
										<ChartTooltip
											cursor={false}
											content={<DarkTip formatLabel={(v) => String(v ?? "")} />}
										/>
										<ChartLegend content={<ChartLegendContent />} />
										{mode === "th" ? (
											<>
												<Bar
													yAxisId="temp"
													dataKey="temp"
													name="温度 °C"
													fill="url(#hbar-temp)"
													background={{ fill: "transparent" }}
													radius={4}
													animationDuration={300}
													animationEasing="ease-out"
												/>
												<Bar
													yAxisId="hum"
													dataKey="hum"
													name="湿度 %"
													fill="url(#hbar-hum)"
													background={{ fill: "transparent" }}
													radius={4}
													animationDuration={300}
													animationEasing="ease-out"
												/>
											</>
										) : (
											<Bar
												yAxisId="light"
												dataKey="light"
												name="光照 AO"
												fill="url(#hbar-light)"
												background={{ fill: "transparent" }}
												radius={4}
												isAnimationActive={false}
											/>
										)}
									</BarChart>
								</ChartContainer>
							</motion.div>
						) : (
							<motion.div
								key={day !== "" ? "noday" : online ? "collect" : "offline"}
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0 }}
								transition={{ duration: 0.25 }}
								className="flex flex-col items-center gap-2 py-14 text-center"
							>
								{day !== "" || online ? (
									<Database className="size-6 text-zinc-600" />
								) : (
									<WifiOff className="size-6 text-zinc-600" />
								)}
								<p className="text-sm font-medium text-zinc-300">
									{day !== ""
										? `${day} 没有数据`
										: online
											? "数据收集中"
											: "Uno 未连接"}
								</p>
								<p className="text-xs text-zinc-500">
									{day !== ""
										? "换个日期，或点范围档回最近"
										: online
											? "backend 每 10s 采样一个点，跑 10 分钟再来"
											: "串口恢复后才会有新采样"}
								</p>
							</motion.div>
						)}
					</AnimatePresence>
				</CardContent>
			</Card>
			{rows.length > 0 && (
				<Card className="rounded-3xl">
					<CardHeader className="flex flex-row items-end justify-between">
						<div>
							<CardTitle>每日汇总</CardTitle>
							<p className="mt-1 text-xs text-zinc-500">
								点任意一行载入该日曲线，日期框清空回最近窗口
							</p>
						</div>
						<span className="shrink-0 font-mono text-xs tabular-nums text-zinc-400">
							{rows.length} 天
						</span>
					</CardHeader>
					<CardContent className="px-2">
						<table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
							<thead>
								<tr className="text-left text-2xs font-medium tracking-wide text-zinc-400 uppercase">
									<th className="px-3 pb-2 font-medium">日期</th>
									<th className="hidden px-3 pb-2 text-right font-medium sm:table-cell">
										采样
									</th>
									<th className="px-3 pb-2 font-medium">30天温度区间</th>
									<th className="px-3 pb-2 text-right font-medium">低 / 高</th>
									<th className="px-3 pb-2 text-right font-medium">均湿</th>
								</tr>
							</thead>
							<tbody>
								{rows.map((d) => {
									const on = day === d.day;
									return (
										<tr
											key={d.day}
											onMouseEnter={() => prefetchHistory(hours, d.day)}
											onFocus={() => prefetchHistory(hours, d.day)}
											onClick={() => setDay(d.day)}
											aria-selected={on}
											className="group cursor-pointer"
										>
											<td className="rounded-l-2xl px-3 py-2.5 group-hover:bg-zinc-950/[0.035] group-aria-selected:bg-zinc-950/[0.06]">
												<div className="flex items-center gap-2.5">
													<span
														className={`h-4 w-0.5 rounded-full transition-colors ${on ? "bg-ink" : "bg-transparent"}`}
													/>
													<span className="font-mono text-code text-ink">
														{d.day.slice(5)}
													</span>
													<span className="text-xs text-zinc-400">
														{dayLabel(d.day)}
													</span>
												</div>
											</td>
											<td className="hidden px-3 py-2.5 text-right font-mono text-xs text-zinc-400 group-hover:bg-zinc-950/[0.035] group-aria-selected:bg-zinc-950/[0.06] sm:table-cell">
												{d.n}
											</td>
											<td className="w-[38%] px-3 py-2.5 group-hover:bg-zinc-950/[0.035] group-aria-selected:bg-zinc-950/[0.06]">
												<RangeBar
													min={d.tMin}
													max={d.tMax}
													avg={d.tAvg}
													base={tBase}
													span={tSpan}
												/>
											</td>
											<td className="px-3 py-2.5 text-right whitespace-nowrap group-hover:bg-zinc-950/[0.035] group-aria-selected:bg-zinc-950/[0.06]">
												<span className="text-zinc-400">
													{d.tMin == null ? "--" : d.tMin.toFixed(1)}
												</span>
												<span className="px-1 text-zinc-300">/</span>
												<span className="font-medium text-ink">
													{d.tMax == null ? "--" : d.tMax.toFixed(1)}
												</span>
												<span className="pl-0.5 text-xs text-zinc-400">°C</span>
											</td>
											<td className="rounded-r-2xl px-3 py-2.5 text-right whitespace-nowrap text-zinc-500 group-hover:bg-zinc-950/[0.035] group-aria-selected:bg-zinc-950/[0.06]">
												{d.hAvg == null ? "--" : `${d.hAvg.toFixed(1)}%`}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</CardContent>
				</Card>
			)}
		</motion.div>
	);
}
