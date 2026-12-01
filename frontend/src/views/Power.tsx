import { Power } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { ViewHeader } from "@/components/ViewHeader";
import { useShutdown } from "@/lib/api";

/** 关机键（Uiverse 融合：黑底圆钮常驻 + hover 变红展开 + 图标左滑文字右进）。 */
function ShutdownButton({
	onClick,
	disabled,
}: {
	onClick: () => void;
	disabled: boolean;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			disabled={disabled}
			aria-label="关机"
			className="group flex h-12 w-12 shrink-0 items-center overflow-hidden rounded-full border-0 bg-zinc-900 font-semibold shadow-[0_0_0_4px_rgb(0,0,0,0.08)] transition-all duration-300 hover:w-36 hover:rounded-full hover:bg-[rgb(255,69,69)] hover:shadow-[0_0_20px_rgba(0,0,0,0.16)] active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:w-12 disabled:hover:bg-zinc-900 disabled:active:translate-x-0 disabled:active:translate-y-0"
		>
			<span className="flex aspect-square h-full shrink-0 items-center justify-center">
				<Power className="size-4 text-white" strokeWidth={2.5} />
			</span>
			<span className="pr-4 text-sm font-semibold whitespace-nowrap text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
				Shutdown
			</span>
		</button>
	);
}

export function PowerView() {
	const shutdown = useShutdown();
	const [confirmPower, setConfirmPower] = useState(false);
	const [powerSent, setPowerSent] = useState(false);
	return (
		<motion.div
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.25 }}
			className="space-y-4"
		>
			<ViewHeader title="电源" description="树莓派安全关机，替代直接拔电" />
			<motion.div
				initial={{ opacity: 0, y: 12 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ type: "spring", bounce: 0, duration: 0.4 }}
			>
				<Card className="rounded-3xl">
					<CardHeader>
						<CardTitle>关机</CardTitle>
						<CardDescription>关机后等绿灯灭再拔电</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="flex flex-wrap items-center gap-3">
							<ShutdownButton
								onClick={() => setConfirmPower(true)}
								disabled={shutdown.isPending || powerSent}
							/>
							{powerSent && (
								<span className="text-sm text-zinc-500">
									关机命令已发送，页面即将失去连接
								</span>
							)}
							{shutdown.isError && (
								<span role="alert" className="text-sm text-red-500">
									{(shutdown.error as Error)?.message ?? "关机失败"}
								</span>
							)}
						</div>
					</CardContent>
				</Card>
			</motion.div>
			<ConfirmDialog
				open={confirmPower}
				onClose={() => setConfirmPower(false)}
				title="确认关机？"
				desc="树莓派将安全关机，需手动通电重启"
				confirmLabel="确认关机"
				danger
				onConfirm={() => {
					setConfirmPower(false);
					setPowerSent(true);
					// 失败要放开按钮，否则报错后永远点不了第二次
					shutdown.mutate(undefined, {
						onError: () => setPowerSent(false),
					});
				}}
			/>
		</motion.div>
	);
}
