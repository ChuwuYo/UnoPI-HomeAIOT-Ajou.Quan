import { Lightbulb, MousePointerClick } from "lucide-react";
import { motion } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeviceState } from "@/lib/api";
import { cn } from "@/lib/utils";

function StateDot({ on }: { on: boolean }) {
	return (
		<motion.span
			initial={false}
			animate={{ scale: on ? 1 : 0.75, opacity: on ? 1 : 0.5 }}
			transition={{ type: "spring", bounce: 0, duration: 0.4 }}
			className={cn(
				"size-2.5 rounded-full",
				on
					? "bg-emerald-500 shadow-[0_0_8px_2px_rgba(16,185,129,0.5)]"
					: "bg-zinc-300",
			)}
		/>
	);
}

function Row({
	icon,
	label,
	active,
	activeText,
	idleText,
}: {
	icon: React.ReactNode;
	label: string;
	active: boolean;
	activeText: string;
	idleText: string;
}) {
	return (
		<div className="flex items-center justify-between py-2">
			<span className="flex items-center gap-2.5 text-sm text-zinc-600">
				<span className="flex size-7 items-center justify-center rounded-full bg-zinc-100">
					{icon}
				</span>
				{label}
			</span>
			<span
				className={`flex items-center gap-2 text-sm font-medium tabular-nums ${
					active ? "text-ink" : "text-zinc-400"
				}`}
			>
				<StateDot on={active} />
				{active ? activeText : idleText}
			</span>
		</div>
	);
}

export function DeviceRow({
	state,
	className,
}: {
	state: DeviceState;
	className?: string;
}) {
	return (
		<div className={cn("grid gap-4 sm:grid-cols-2", className)}>
			<Card className="rounded-3xl">
				<CardHeader className="flex flex-row items-center justify-between">
					<CardTitle>按钮</CardTitle>
					<span className="font-mono text-xs tabular-nums text-zinc-400">
						D2 · D3
					</span>
				</CardHeader>
				<CardContent className="divide-y divide-black/5">
					<Row
						icon={<MousePointerClick className="size-4 text-zinc-400" />}
						label="按钮 A · D2"
						active={state.btnA === 1}
						activeText="按下"
						idleText="松开"
					/>
					<Row
						icon={<MousePointerClick className="size-4 text-zinc-400" />}
						label="按钮 B · D3"
						active={state.btnB === 1}
						activeText="按下"
						idleText="松开"
					/>
				</CardContent>
			</Card>
			<Card className="rounded-3xl">
				<CardHeader className="flex flex-row items-center justify-between">
					<CardTitle>执行器</CardTitle>
					<span className="font-mono text-xs tabular-nums text-zinc-400">
						D8 · D9
					</span>
				</CardHeader>
				<CardContent className="divide-y divide-black/5">
					<Row
						icon={<Lightbulb className="size-4 text-zinc-400" />}
						label="LED1 · D8 异或"
						active={state.led1 === 1}
						activeText="亮"
						idleText="灭"
					/>
					<Row
						icon={<Lightbulb className="size-4 text-zinc-400" />}
						label="LED2 · D9 自动照明"
						active={state.led2 === 1}
						activeText="亮"
						idleText="灭"
					/>
				</CardContent>
			</Card>
		</div>
	);
}
