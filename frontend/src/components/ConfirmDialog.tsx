import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

/** 原生 dialog 确认框：showModal 进 top layer；html.dialog-open 把 gutter 涂成遮罩色。 */
export function ConfirmDialog({
	open,
	onClose,
	title,
	desc,
	confirmLabel,
	danger = false,
	onConfirm,
}: {
	open: boolean;
	onClose: () => void;
	title: string;
	desc: string;
	confirmLabel: string;
	danger?: boolean;
	onConfirm: () => void;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		if (open) {
			if (!el.open) el.showModal();
			document.documentElement.classList.add("dialog-open");
			return () => document.documentElement.classList.remove("dialog-open");
		}
		if (el.open) el.close();
		document.documentElement.classList.remove("dialog-open");
	}, [open]);
	return (
		<dialog
			ref={ref}
			onClose={onClose}
			onKeyDown={(e) => {
				if (e.key === "Escape") e.currentTarget.close();
			}}
			onClick={(e) => {
				if (e.target === e.currentTarget) e.currentTarget.close();
			}}
			className="m-0 h-dvh w-full max-h-none max-w-none border-0 bg-transparent p-4 backdrop:bg-black/40 open:flex open:items-center open:justify-center"
		>
			<div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl">
				<h3 className="text-base font-medium tracking-tight text-ink">
					{title}
				</h3>
				<p className="mt-2 font-mono text-xs tabular-nums text-zinc-500">
					{desc}
				</p>
				<div className="mt-5 flex justify-end gap-2">
					<Button variant="outline" onClick={onClose}>
						取消
					</Button>
					<Button
						variant={danger ? "destructive" : "default"}
						onClick={onConfirm}
					>
						{confirmLabel}
					</Button>
				</div>
			</div>
		</dialog>
	);
}
