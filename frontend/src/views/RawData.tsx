import { motion } from "motion/react";
import { SerialTerminal, StateJson } from "@/components/LivePanels";
import { ViewHeader } from "@/components/ViewHeader";
import type { DeviceState } from "@/lib/api";

export function RawData({ data }: { data: DeviceState }) {
	return (
		<motion.div
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.25 }}
			className="space-y-4"
		>
			<ViewHeader title="原始数据" description="串口行 / API_STATE" />
			<div className="grid items-start gap-4 xl:grid-cols-2">
				<SerialTerminal state={data} />
				<StateJson state={data} />
			</div>
		</motion.div>
	);
}
