import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 透视层。旋转必须落在带 preserve-3d 的卡片上，见 MetricCards。 */
export function TiltCard({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("h-full [perspective:1000px]", className)}>
			{children}
		</div>
	);
}

/** 静止贴地；卡片 hover 升到 z，再指到该元素升到 hoverZ。 */
export function Lift({
	z,
	hoverZ = z,
	className,
	children,
}: {
	z: number;
	hoverZ?: number;
	className?: string;
	children: ReactNode;
}) {
	return (
		<div
			className={cn(
				"inline-block [transform:translate3d(0,0,0px)] transition-transform duration-500 ease-in-out group-hover/card:[transform:translate3d(0,0,var(--lift))] hover:[transform:translate3d(0,0,var(--lift-hover))] motion-reduce:transition-none motion-reduce:group-hover/card:[transform:none] motion-reduce:hover:[transform:none]",
				className,
			)}
			style={
				{
					"--lift": `${z}px`,
					"--lift-hover": `${hoverZ}px`,
				} as CSSProperties
			}
		>
			{children}
		</div>
	);
}
