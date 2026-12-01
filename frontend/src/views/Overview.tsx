import { TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import { DeviceRow } from "@/components/DeviceRow";
import { ErrorState } from "@/components/ErrorState";
import { XorLogic } from "@/components/LivePanels";
import { MetricCards } from "@/components/MetricCards";
import { TempChart } from "@/components/TempChart";
import { Skeleton } from "@/components/ui/skeleton";
import type { DeviceState, TempPoint } from "@/lib/api";

const spring = { type: "spring", bounce: 0, duration: 0.4 } as const;

export function LoadingState() {
	return (
		<div className="space-y-4">
			<div className="grid gap-4 sm:grid-cols-3">
				<Skeleton className="h-44 rounded-3xl" />
				<Skeleton className="h-44 rounded-3xl" />
				<Skeleton className="h-44 rounded-3xl" />
			</div>
			<Skeleton className="h-80 rounded-3xl" />
		</div>
	);
}

function AlarmBanner({ state }: { state: DeviceState }) {
	const alarms = state.alarms ?? [];
	if (alarms.length === 0) return null;
	return (
		<motion.div
			role="alert"
			initial={{ opacity: 0, y: -8 }}
			animate={{ opacity: 1, y: 0 }}
			transition={spring}
			className="flex items-center gap-3 rounded-3xl border border-red-500/25 bg-red-500/[0.06] px-5 py-3.5"
		>
			<span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-red-500/10">
				<TriangleAlert className="size-4 text-red-500" />
			</span>
			<p className="text-sm font-medium text-red-600">
				{alarms.map((alarm, i) => {
					const isTemp = alarm.type === "tempHi";
					return (
						<span key={alarm.type}>
							{i > 0 && <span className="mx-2 text-red-300">·</span>}
							{isTemp ? "温度超限" : "湿度超限"}：当前{" "}
							<span className="font-mono tabular-nums">
								{alarm.value}
								{isTemp ? "°C" : "%"}
							</span>{" "}
							/ 阈值{" "}
							<span className="font-mono tabular-nums">
								{alarm.limit}
								{isTemp ? "°C" : "%"}
							</span>
						</span>
					);
				})}
				<a
					href="#/control"
					className="ml-2 font-normal text-red-500 underline underline-offset-4 hover:text-red-600"
				>
					去控制页调整阈值
				</a>
			</p>
		</motion.div>
	);
}

export function Overview({
	data,
	points,
}: {
	data: DeviceState;
	points: TempPoint[];
}) {
	return (
		<motion.div
			key="dash"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.25 }}
			className="space-y-4"
		>
			<AlarmBanner state={data} />
			<motion.div
				initial={{ opacity: 0, y: 12 }}
				animate={{ opacity: 1, y: 0 }}
				transition={spring}
			>
				<MetricCards state={data} />
			</motion.div>
			<motion.div
				initial={{ opacity: 0, y: 12 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ ...spring, delay: 0.04 }}
				className="grid gap-4 2xl:grid-cols-3"
			>
				{/* 硬件带：2xl 起按钮/执行器/异或同排（DeviceRow 两层网格用 contents 并入本行，窄屏仍各自成行；
				    每卡 ≥23rem（≈370px @16px）才装得下异或图，故不用 xl） */}
				<DeviceRow state={data} className="2xl:contents" />
				<XorLogic state={data} />
			</motion.div>
			<motion.div
				initial={{ opacity: 0, y: 12 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ ...spring, delay: 0.08 }}
			>
				<TempChart points={points} now={Date.parse(data.time)} />
			</motion.div>
			<footer className="flex items-center justify-between gap-4 border-t border-black/5 pt-3 font-mono text-2xs tabular-nums text-zinc-400">
				<span className="truncate">
					Uno R3 · CH340 · /dev/ttyUSB0 · 9600 8N1
				</span>
				<span className="shrink-0">FastAPI :8000</span>
			</footer>
		</motion.div>
	);
}

export function OverviewError() {
	return (
		<motion.div
			key="err"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.25 }}
		>
			<ErrorState />
		</motion.div>
	);
}
