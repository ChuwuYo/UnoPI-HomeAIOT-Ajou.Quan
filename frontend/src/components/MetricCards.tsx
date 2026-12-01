import NumberFlow from "@number-flow/react";
import { Droplets, Sun, Thermometer } from "lucide-react";
import { Lift, TiltCard } from "@/components/TiltCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeviceState } from "@/lib/api";
import { useConfig } from "@/lib/api";

const tiltCardClass =
	"h-full overflow-visible rounded-3xl transform-3d transition-transform duration-500 ease-in-out hover:[transform:rotate3d(0.5,1,0,18deg)] motion-reduce:transition-none motion-reduce:hover:[transform:none]";

function BigNumber({
	value,
	digits = 1,
	unit,
	animated = true,
}: {
	value: number | null | undefined;
	digits?: number;
	unit: string;
	animated?: boolean;
}) {
	if (value == null) return <span className="text-zinc-300">--</span>;
	return (
		<span className="[transform-style:flat]">
			<NumberFlow
				value={value}
				animated={animated}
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
			<span className="ml-1 text-2xl font-medium text-zinc-400">{unit}</span>
		</span>
	);
}

function LevelBadge({ label, tone }: { label: string; tone: string }) {
	return (
		<span className={`rounded-full px-3 py-1 text-sm font-medium ${tone}`}>
			{label}
		</span>
	);
}

const TEMP_LEVELS: { max: number; label: string; tone: string }[] = [
	{ max: 10, label: "严寒", tone: "bg-sky-500/10 text-sky-600" },
	{ max: 16, label: "偏凉", tone: "bg-cyan-500/10 text-cyan-600" },
	{ max: 26, label: "舒适", tone: "bg-emerald-500/10 text-emerald-600" },
	{ max: 30, label: "闷热", tone: "bg-amber-500/10 text-amber-600" },
	{ max: Infinity, label: "炎热", tone: "bg-red-500/10 text-red-500" },
];

function TempBadge({ temp }: { temp: number | null | undefined }) {
	if (temp == null)
		return <LevelBadge label="探头异常" tone="bg-red-500/10 text-red-500" />;
	const level = TEMP_LEVELS.find((l) => temp < l.max) ?? TEMP_LEVELS[0];
	return <LevelBadge label={level.label} tone={level.tone} />;
}

function HumBadge({ hum }: { hum: number | null | undefined }) {
	if (hum == null)
		return <LevelBadge label="探头异常" tone="bg-red-500/10 text-red-500" />;
	const level =
		hum < 40
			? { label: "偏干", tone: "bg-amber-500/10 text-amber-600" }
			: hum <= 65
				? { label: "舒适", tone: "bg-emerald-500/10 text-emerald-600" }
				: { label: "潮湿", tone: "bg-sky-500/10 text-sky-600" };
	return <LevelBadge label={level.label} tone={level.tone} />;
}

/** 光照标尺：0–1023 全量程 + 可配阈值刻线 + 当前针。 */
function LightGauge({
	value,
	thr,
}: {
	value: number | null | undefined;
	thr: number;
}) {
	const pct =
		value == null ? 0 : Math.min(100, Math.max(0, (value / 1023) * 100));
	return (
		<div className="mt-3">
			<div className="relative h-1.5 overflow-visible rounded-full bg-zinc-100">
				<div
					className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-200 via-amber-400 to-zinc-700"
					style={{ width: `${pct}%` }}
				/>
				<div
					className="absolute -top-1 h-3.5 w-0.5 bg-zinc-950"
					style={{ left: `${(thr / 1023) * 100}%` }}
					title={`阈值 ${thr}`}
				/>
			</div>
			<div className="mt-1 flex justify-between font-mono text-3xs tabular-nums text-zinc-400">
				<span>0 亮</span>
				<span>{thr} 阈值</span>
				<span>1023 暗</span>
			</div>
		</div>
	);
}

function IconChip({ children }: { children: React.ReactNode }) {
	return (
		<span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-100">
			{children}
		</span>
	);
}

export function MetricCards({ state }: { state: DeviceState }) {
	const { data: cfg } = useConfig();
	const thr = cfg?.lightThr ?? 790;
	return (
		<div className="grid gap-4 sm:grid-cols-3">
			<TiltCard>
				<Card className={tiltCardClass}>
					<CardHeader className="flex flex-row items-center justify-between overflow-visible transform-3d [container-type:normal]">
						<Lift z={32} hoverZ={40}>
							<span className="flex items-center gap-2.5">
								<IconChip>
									<Thermometer className="size-4 text-zinc-500" />
								</IconChip>
								<CardTitle>温度</CardTitle>
							</span>
						</Lift>
						<TempBadge temp={state.temp} />
					</CardHeader>
					<CardContent className="overflow-visible transform-3d">
						<Lift z={28} hoverZ={36} className="block">
							<div className="text-5xl font-semibold tracking-tight text-ink tabular-nums">
								<BigNumber value={state.temp} unit="°C" />
							</div>
						</Lift>
						<Lift z={16} hoverZ={24} className="block">
							<p className="mt-2 font-mono text-xs tabular-nums text-zinc-500">
								当天最高 {state.tempMax?.toFixed(1) ?? "--"} / 最低{" "}
								{state.tempMin?.toFixed(1) ?? "--"}
							</p>
						</Lift>
					</CardContent>
				</Card>
			</TiltCard>
			<TiltCard>
				<Card className={tiltCardClass}>
					<CardHeader className="flex flex-row items-center justify-between overflow-visible transform-3d [container-type:normal]">
						<Lift z={32} hoverZ={40}>
							<span className="flex items-center gap-2.5">
								<IconChip>
									<Droplets className="size-4 text-zinc-500" />
								</IconChip>
								<CardTitle>湿度</CardTitle>
							</span>
						</Lift>
						<HumBadge hum={state.humidity} />
					</CardHeader>
					<CardContent className="overflow-visible transform-3d">
						<Lift z={28} hoverZ={36} className="block">
							<div className="text-5xl font-semibold tracking-tight text-ink tabular-nums">
								<BigNumber value={state.humidity} unit="%" />
							</div>
						</Lift>
						<Lift z={16} hoverZ={24} className="block">
							<p className="mt-2 text-xs text-zinc-500">DHT11 · ≥2s 采样</p>
						</Lift>
					</CardContent>
				</Card>
			</TiltCard>
			<TiltCard>
				<Card className={tiltCardClass}>
					<CardHeader className="flex flex-row items-center justify-between overflow-visible transform-3d [container-type:normal]">
						<Lift z={32} hoverZ={40}>
							<span className="flex items-center gap-2.5">
								<IconChip>
									<Sun className="size-4 text-zinc-500" />
								</IconChip>
								<CardTitle>光照</CardTitle>
							</span>
						</Lift>
						<span
							className={`rounded-full px-3 py-1 text-sm font-medium ${
								state.led2 === 1
									? "bg-emerald-500/10 text-emerald-600"
									: "bg-zinc-500/10 text-zinc-500"
							}`}
						>
							LED2 {state.led2 ? "亮" : "灭"}
						</span>
					</CardHeader>
					<CardContent className="overflow-visible transform-3d">
						<Lift z={28} hoverZ={36} className="block">
							<div className="text-5xl font-semibold tracking-tight text-ink tabular-nums">
								<BigNumber value={state.light} digits={0} unit="" />
							</div>
						</Lift>
						<Lift z={16} hoverZ={24} className="block">
							<p className="mt-2 font-mono text-xs tabular-nums text-zinc-500">
								KY-018 AO · 阈值 {thr}
							</p>
						</Lift>
						<LightGauge value={state.light} thr={thr} />
					</CardContent>
				</Card>
			</TiltCard>
		</div>
	);
}
