import { cn } from "@/lib/utils";

/**
 * 分段切换（全站唯一实现）。
 * light 跑白卡/页面上，dark 跑深色数据面板里；两处圆角/内距/激活色不再各写一份。
 */
export function Segmented<T extends string>({
	options,
	value,
	onChange,
	disabled,
	variant = "light",
	size = "md",
	ariaLabel,
}: {
	options: { value: T; label: string }[];
	value: T;
	onChange: (v: T) => void;
	disabled?: boolean;
	variant?: "light" | "dark";
	size?: "md" | "sm";
	ariaLabel?: string;
}) {
	return (
		<fieldset
			disabled={disabled}
			className={cn(
				"inline-flex min-w-0 rounded-full border-0 p-1",
				variant === "light" ? "bg-zinc-100" : "bg-white/10",
				size === "md" ? "p-1" : "p-0.5",
				disabled && "opacity-50",
			)}
		>
			{ariaLabel != null && ariaLabel !== "" && (
				<legend className="sr-only">{ariaLabel}</legend>
			)}
			{options.map((o) => {
				const active = value === o.value;
				return (
					<button
						key={o.value}
						type="button"
						disabled={disabled}
						aria-pressed={active}
						onClick={() => onChange(o.value)}
						className={cn(
							"t-press rounded-full font-medium disabled:cursor-not-allowed",
							size === "md" ? "px-4 py-1.5 text-sm" : "px-3 py-1 text-xs",
							variant === "light"
								? active
									? "bg-zinc-950 text-white shadow-sm"
									: "text-zinc-500 hover:text-zinc-900"
								: active
									? "bg-white text-zinc-950 shadow-sm"
									: "text-zinc-400 hover:text-zinc-100",
						)}
					>
						{o.label}
					</button>
				);
			})}
		</fieldset>
	);
}
