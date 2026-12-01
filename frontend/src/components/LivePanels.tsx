import { Braces, CircleDot, FileJson } from "lucide-react";
import { motion } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DeviceState } from "@/lib/api";
import { cn } from "@/lib/utils";

/** H1 异或逻辑可视化：A ⊕ B = LED1，活线。外壳走统一 Card 原子。 */
export function XorLogic({ state }: { state: DeviceState }) {
	const a = state.btnA === 1;
	const b = state.btnB === 1;
	const out = state.led1 === 1;
	return (
		<Card className="rounded-3xl">
			<CardHeader className="flex flex-row items-center justify-between">
				<CardTitle>异或门 · H1</CardTitle>
				<span className="font-mono text-xs tabular-nums text-zinc-400">
					D2 ⊕ D3 → D8
				</span>
			</CardHeader>
			<CardContent>
				<div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
					<InputPill label="A" on={a} />
					<InputPill label="B" on={b} />
					<span
						aria-hidden
						className="flex size-10 shrink-0 items-center justify-center rounded-full bg-zinc-950 text-lg font-medium text-white ring-1 ring-black/10"
					>
						⊕
					</span>
					<div className="flex flex-col items-center gap-1.5">
						<motion.span
							initial={false}
							animate={{
								scale: out ? 1.15 : 1,
								opacity: out ? 1 : 0.45,
							}}
							transition={{ type: "spring", bounce: 0, duration: 0.4 }}
							className={cn(
								"size-9 rounded-full",
								out
									? "bg-emerald-400 shadow-[0_0_24px_6px_rgba(16,185,129,0.45)]"
									: "bg-zinc-200",
							)}
						/>
						<span className="font-mono text-xs tabular-nums text-zinc-500">
							{Number(a)} ⊕ {Number(b)} = {Number(out)}
						</span>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}

function InputPill({ label, on }: { label: string; on: boolean }) {
	return (
		<div className="flex flex-col items-center gap-1.5">
			<motion.span
				initial={false}
				animate={{ scale: on ? 1.1 : 1 }}
				transition={{ type: "spring", bounce: 0, duration: 0.4 }}
				className={cn(
					"flex h-9 w-12 items-center justify-center rounded-full text-sm font-semibold",
					on ? "bg-zinc-950 text-white" : "bg-zinc-100 text-zinc-400",
				)}
			>
				{label}
			</motion.span>
			<span className="font-mono text-xs text-zinc-500">
				{on ? "按下" : "松开"}
			</span>
		</div>
	);
}

/** 实时串口行终端：深色代码窗，Claude 式。 */
export function SerialTerminal({ state }: { state: DeviceState }) {
	const json = JSON.stringify(
		{
			t: state.temp,
			h: state.humidity,
			light: state.light,
			btnA: state.btnA,
			btnB: state.btnB,
			led1: state.led1,
			led2: state.led2,
		},
		null,
		1,
	);
	return (
		<Card className="t-panel-dark overflow-hidden rounded-3xl border border-white/10 bg-zinc-900 text-zinc-50">
			<div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
				<span className="flex items-center gap-2.5 text-xs font-medium text-zinc-400">
					<span aria-hidden className="flex items-center gap-1.5">
						<span className="size-2.5 rounded-full bg-[#ff5f57]" />
						<span className="size-2.5 rounded-full bg-[#febc2e]" />
						<span className="size-2.5 rounded-full bg-[#28c840]" />
					</span>
					<span className="flex items-center gap-1.5">
						<Braces className="size-3.5" />
						serial · 9600 8N1 · /dev/ttyUSB0
					</span>
				</span>
				<span className="flex items-center gap-1.5 font-mono text-2xs tabular-nums text-zinc-500">
					<CircleDot className="size-3 animate-pulse text-emerald-400" />
					实时
				</span>
			</div>
			<pre className="overflow-x-auto p-5 font-mono text-code leading-relaxed text-zinc-200 tabular-nums">
				{json}
			</pre>
		</Card>
	);
}

/** Pi 吐给网页的原样：GET /api/state 响应体，与上行串口行对照看（极值/mode/alarms 是 Pi 侧算的）。 */
export function StateJson({ state }: { state: DeviceState }) {
	return (
		<Card className="t-panel-dark overflow-hidden rounded-3xl border border-white/10 bg-zinc-900 text-zinc-50">
			<div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
				<span className="flex items-center gap-2.5 text-xs font-medium text-zinc-400">
					<span aria-hidden className="flex items-center gap-1.5">
						<span className="size-2.5 rounded-full bg-[#ff5f57]" />
						<span className="size-2.5 rounded-full bg-[#febc2e]" />
						<span className="size-2.5 rounded-full bg-[#28c840]" />
					</span>
					<span className="flex items-center gap-1.5">
						<FileJson className="size-3.5" />
						GET /api/state · 1s 轮询
					</span>
				</span>
				<span className="flex items-center gap-1.5 font-mono text-2xs tabular-nums text-zinc-500">
					<CircleDot className="size-3 animate-pulse text-emerald-400" />
					{state.ok ? "200 OK" : "ok:false"}
				</span>
			</div>
			<pre className="overflow-x-auto p-5 font-mono text-code leading-relaxed text-zinc-200 tabular-nums">
				{JSON.stringify(state, null, 1)}
			</pre>
		</Card>
	);
}
