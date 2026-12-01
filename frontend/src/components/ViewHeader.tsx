import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 视图页头：标题 + 一句说明 + 右侧操作区（五视图同一节奏）。 */
export function ViewHeader({
	title,
	description,
	actions,
	className,
}: {
	title: string;
	description?: string;
	actions?: ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
				className,
			)}
		>
			<div>
				<h2 className="text-lg font-semibold tracking-tight text-ink">
					{title}
				</h2>
				{description != null && description !== "" && (
					<p className="mt-1 text-sm text-zinc-500">{description}</p>
				)}
			</div>
			{actions != null && (
				<div className="flex flex-wrap items-center gap-2">{actions}</div>
			)}
		</div>
	);
}
