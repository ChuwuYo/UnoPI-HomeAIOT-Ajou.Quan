import { Badge } from "@/components/ui/badge";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { DeviceState } from "@/lib/api";
import { SHELL_FRAME } from "@/lib/layout";
import { cn } from "@/lib/utils";

function fmtTime(iso: string): string {
	const d = new Date(iso);
	return Number.isNaN(d.getTime())
		? "--:--:--"
		: d.toLocaleTimeString("zh-CN", { hour12: false });
}

export function StatusHeader({ state }: { state?: DeviceState }) {
	const online = state?.ok === true;
	const alarms = online ? (state?.alarms ?? []) : [];
	return (
		<header className="sticky top-0 z-10 border-b border-black/5 bg-white/75 backdrop-blur-xl">
			<div
				className={cn(
					SHELL_FRAME,
					"flex h-16 items-center justify-between gap-4",
				)}
			>
				<div className="flex min-w-0 items-center gap-3">
					<SidebarTrigger />
					<div className="min-w-0">
						<h1 className="truncate text-lg font-bold tracking-tight text-ink">
							UnoPI-HomeAIOT-Ajou.Quan · H1–H5
						</h1>
						<p className="truncate text-xs text-zinc-500">
							Arduino Uno → 树莓派 → Web
						</p>
					</div>
				</div>
				<div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
					<span
						title="树莓派当前时间"
						className="hidden font-mono text-xs tabular-nums text-zinc-500 sm:inline"
					>
						{state ? fmtTime(state.time) : "--:--:--"}
					</span>
					{online && state?.mode === "manual" && (
						<Badge className="border-transparent bg-amber-500/10 text-amber-600">
							手动
						</Badge>
					)}
					{alarms.map((alarm) => (
						<Badge key={alarm.type} variant="destructive">
							{alarm.type === "tempHi" ? "温度超限" : "湿度超限"}
						</Badge>
					))}
					{online ? (
						<Badge className="border-transparent bg-emerald-500/10 text-emerald-600">
							<span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
							在线
						</Badge>
					) : (
						<Badge variant="destructive">Sensor Error</Badge>
					)}
				</div>
			</div>
		</header>
	);
}
