import { WifiOff } from "lucide-react";
import { motion } from "motion/react";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@/components/ui/empty";

export function ErrorState() {
	return (
		<motion.div
			initial={{ x: 0 }}
			animate={{ x: [0, -8, 8, -6, 6, 0] }}
			transition={{ duration: 0.4, ease: "easeInOut" }}
		>
			<Empty
				role="alert"
				className="rounded-3xl border border-red-500/20 bg-red-500/[0.03] py-16"
			>
				<EmptyHeader>
					<EmptyMedia variant="icon" className="size-11 bg-red-500/10">
						<WifiOff className="size-5 text-red-500" />
					</EmptyMedia>
					<EmptyTitle className="text-lg text-ink">Sensor Error</EmptyTitle>
					<EmptyDescription>
						串口链路中断或 Uno 未连接，恢复后自动消失
						<br />
						<span className="t-shimmer">重连中…</span>
					</EmptyDescription>
				</EmptyHeader>
			</Empty>
		</motion.div>
	);
}
