import { useEffect, useRef, useState } from "react";

/** 行内瞬时提示：transitions-dev toast 的入场/退场，2s 由调用方关掉 show。 */
export function FlashNote({
	show,
	children,
}: {
	show: boolean;
	children: React.ReactNode;
}) {
	const [mounted, setMounted] = useState(show);
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLParagraphElement>(null);

	useEffect(() => {
		if (show) {
			setMounted(true);
			return;
		}
		setOpen(false);
		const timer = window.setTimeout(() => setMounted(false), 250);
		return () => window.clearTimeout(timer);
	}, [show]);

	// 挂载提交后再加 is-open，否则第一帧已是展开态，入场被跳过
	useEffect(() => {
		if (!mounted || !show) return;
		const el = ref.current;
		const frame = requestAnimationFrame(() => {
			if (el) void el.offsetWidth;
			setOpen(true);
		});
		return () => cancelAnimationFrame(frame);
	}, [mounted, show]);

	if (!mounted) return null;
	return (
		<p
			ref={ref}
			role="alert"
			className={`t-toast text-sm text-red-500 ${open ? "is-open" : ""}`}
		>
			{children}
		</p>
	);
}
