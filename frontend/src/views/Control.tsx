import {
	Check,
	Lightbulb,
	Loader2,
	SlidersHorizontal,
	TriangleAlert,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FlashNote } from "@/components/FlashNote";
import { Segmented } from "@/components/Segmented";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ViewHeader } from "@/components/ViewHeader";
import { useConfig, useDeviceState, useSetConfig } from "@/lib/api";

export function Control() {
	const { data: cfg, isLoading } = useConfig();
	const { data: state } = useDeviceState();
	const setConfig = useSetConfig();
	const online = state?.ok === true;
	const [tempHi, setTempHi] = useState("");
	const [humHi, setHumHi] = useState("");
	const [lightThr, setLightThr] = useState("");
	const [justSaved, setJustSaved] = useState(false);
	const [formError, setFormError] = useState("");
	const [linkError, setLinkError] = useState(false);
	const [confirmReset, setConfirmReset] = useState(false);
	// 服务端值只在首次加载时填入，之后不再覆盖正在输入的内容
	const initialized = useRef(false);
	const linkTimer = useRef(0);

	useEffect(() => {
		if (cfg && !initialized.current) {
			initialized.current = true;
			setTempHi(String(cfg.tempHi));
			setHumHi(String(cfg.humHi));
			setLightThr(String(cfg.lightThr));
		}
	}, [cfg]);

	if (isLoading || !cfg) {
		return (
			<div className="grid gap-4 sm:grid-cols-2">
				<Skeleton className="h-44 rounded-3xl" />
				<Skeleton className="h-44 rounded-3xl" />
			</div>
		);
	}

	const DEFAULTS = { tempHi: 30, humHi: 80, lightThr: 790 };
	const isDefault =
		Number(tempHi) === DEFAULTS.tempHi &&
		Number(humHi) === DEFAULTS.humHi &&
		Number(lightThr) === DEFAULTS.lightThr;

	const resetDefaults = () => {
		setTempHi(String(DEFAULTS.tempHi));
		setHumHi(String(DEFAULTS.humHi));
		setLightThr(String(DEFAULTS.lightThr));
		setFormError("");
		setConfirmReset(false);
		setConfig.mutate(
			{ ...DEFAULTS },
			{
				onSuccess: () => {
					setJustSaved(true);
					window.setTimeout(() => setJustSaved(false), 1600);
				},
			},
		);
	};

	const onUno = (run: () => void) => {
		if (!online) {
			setLinkError(true);
			window.clearTimeout(linkTimer.current);
			linkTimer.current = window.setTimeout(() => setLinkError(false), 2000);
			return;
		}
		setLinkError(false);
		run();
	};

	const saveThresholds = () => {
		const t = Number(tempHi);
		const h = Number(humHi);
		const l = Number(lightThr);
		if (tempHi.trim() === "" || Number.isNaN(t)) {
			setFormError("温度上限请输入数字");
			return;
		}
		if (t < -40 || t > 80) {
			setFormError("温度上限需在 -40–80 之间");
			return;
		}
		if (humHi.trim() === "" || Number.isNaN(h)) {
			setFormError("湿度上限请输入数字");
			return;
		}
		if (h < 0 || h > 100) {
			setFormError("湿度上限需在 0–100 之间");
			return;
		}
		if (lightThr.trim() === "" || !Number.isInteger(l) || l < 0 || l > 1023) {
			setFormError("光照阈值请输入 0–1023 的整数");
			return;
		}
		setFormError("");
		setConfirmReset(false);
		setConfig.mutate(
			{ tempHi: t, humHi: h, lightThr: l },
			{
				onSuccess: () => {
					setJustSaved(true);
					window.setTimeout(() => setJustSaved(false), 1600);
				},
			},
		);
	};

	return (
		<motion.div
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.25 }}
			className="space-y-4"
		>
			<ViewHeader
				title="控制"
				description="自动：KY-018 阈值控 LED2；手动：强制值立即下发 Uno"
			/>
			{/* 两行网格：上行模式/强制，阈值卡 sm 起独占下一整行 —— 字段行要 ≥41rem（≈660px @16px 根字号），
			    塞进 1/3 栏会折行、还把上排两张卡拉高（2560 实拍更差）；宽屏留白由 SHELL_FRAME 收口，不靠加栏 */}
			<div className="grid gap-4 sm:grid-cols-2">
				<motion.div
					initial={{ opacity: 0, y: 12 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ type: "spring", bounce: 0, duration: 0.4 }}
				>
					<Card className="rounded-3xl h-full">
						<CardHeader className="flex flex-row items-center gap-2.5">
							<span className="flex size-8 items-center justify-center rounded-full bg-zinc-100">
								<SlidersHorizontal className="size-4 text-zinc-500" />
							</span>
							<CardTitle>照明模式</CardTitle>
						</CardHeader>
						<CardContent className="space-y-3">
							<Segmented
								ariaLabel="照明模式"
								options={[
									{ value: "auto", label: "自动" },
									{ value: "manual", label: "手动" },
								]}
								value={cfg.mode}
								onChange={(v) => onUno(() => setConfig.mutate({ mode: v }))}
								disabled={setConfig.isPending}
							/>
							<p className="text-xs text-zinc-500">
								{cfg.mode === "manual"
									? "手动模式：两灯取强制值，心跳回显 mode=manual。"
									: "自动模式：LED1 异或逻辑，LED2 跟光敏阈值。"}
							</p>
							<FlashNote show={linkError}>Uno 未连接</FlashNote>
						</CardContent>
					</Card>
				</motion.div>
				<motion.div
					initial={{ opacity: 0, y: 12 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ type: "spring", bounce: 0, duration: 0.4, delay: 0.04 }}
				>
					<Card className="rounded-3xl h-full">
						<CardHeader className="flex flex-row items-center gap-2.5">
							<span className="flex size-8 items-center justify-center rounded-full bg-zinc-100">
								<Lightbulb className="size-4 text-zinc-500" />
							</span>
							<CardTitle>LED 强制</CardTitle>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="flex items-center justify-between gap-2">
								<span className="text-sm text-zinc-600">LED1 · D8</span>
								<Segmented
									ariaLabel="LED1 强制"
									options={[
										{ value: "0", label: "灭" },
										{ value: "1", label: "亮" },
									]}
									value={String(cfg.led1)}
									onChange={(v) =>
										onUno(() => setConfig.mutate({ led1: Number(v) as 0 | 1 }))
									}
									disabled={setConfig.isPending || cfg.mode !== "manual"}
								/>
							</div>
							<div className="flex items-center justify-between gap-2">
								<span className="text-sm text-zinc-600">LED2 · D9</span>
								<Segmented
									ariaLabel="LED2 强制"
									options={[
										{ value: "0", label: "灭" },
										{ value: "1", label: "亮" },
									]}
									value={String(cfg.led2)}
									onChange={(v) =>
										onUno(() => setConfig.mutate({ led2: Number(v) as 0 | 1 }))
									}
									disabled={setConfig.isPending || cfg.mode !== "manual"}
								/>
							</div>
							<p className="text-xs text-zinc-500">
								{cfg.mode === "manual"
									? "手动模式下立即下发 Uno。"
									: "切到手动模式后生效（LED1 自动=异或，LED2 自动=光敏）。"}
							</p>
						</CardContent>
					</Card>
				</motion.div>
				{/* 阈值卡并进同一网格：gap 与网格统一，h-full 与上排等高 */}
				<motion.div
					initial={{ opacity: 0, y: 12 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ type: "spring", bounce: 0, duration: 0.4, delay: 0.08 }}
					className="h-full sm:col-span-2"
				>
					<Card className="h-full rounded-3xl">
						<CardHeader className="flex flex-row items-center gap-2.5">
							<span className="flex size-8 items-center justify-center rounded-full bg-zinc-100">
								<TriangleAlert className="size-4 text-zinc-500" />
							</span>
							<span>
								<CardTitle>报警阈值</CardTitle>
								<CardDescription>超限即在总览与顶栏亮红徽标</CardDescription>
							</span>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="flex items-center justify-between gap-2">
								<span className="text-sm text-zinc-600">测试流水灯</span>
								<Segmented
									ariaLabel="测试流水灯"
									options={[
										{ value: "0", label: "关" },
										{ value: "1", label: "开" },
									]}
									value={String(cfg.chase ?? 0)}
									onChange={(v) =>
										onUno(() => setConfig.mutate({ chase: Number(v) as 0 | 1 }))
									}
									disabled={setConfig.isPending || cfg.mode !== "manual"}
								/>
							</div>
							<div className="flex flex-wrap items-end gap-3">
								<label htmlFor="tempHi" className="space-y-1.5 text-sm">
									<span className="text-zinc-600">
										温度上限 °C（当前 {cfg.tempHi}）
									</span>
									<Input
										id="tempHi"
										type="text"
										inputMode="decimal"
										className="w-32 font-mono tabular-nums"
										value={tempHi}
										onChange={(e) => setTempHi(e.target.value)}
									/>
								</label>
								<label htmlFor="humHi" className="space-y-1.5 text-sm">
									<span className="text-zinc-600">
										湿度上限 %（当前 {cfg.humHi}）
									</span>
									<Input
										id="humHi"
										type="text"
										inputMode="decimal"
										className="w-32 font-mono tabular-nums"
										value={humHi}
										onChange={(e) => setHumHi(e.target.value)}
									/>
								</label>
								<label htmlFor="lightThr" className="space-y-1.5 text-sm">
									<span className="text-zinc-600">
										光照阈值 AO（当前 {cfg.lightThr}）
									</span>
									<Input
										id="lightThr"
										type="text"
										inputMode="numeric"
										className="w-32 font-mono tabular-nums"
										value={lightThr}
										onChange={(e) => setLightThr(e.target.value)}
									/>
								</label>
								<Button
									onClick={saveThresholds}
									disabled={
										setConfig.isPending ||
										justSaved ||
										(Number(tempHi) === cfg.tempHi &&
											Number(humHi) === cfg.humHi &&
											Number(lightThr) === cfg.lightThr)
									}
									className="min-w-20"
								>
									<AnimatePresence mode="wait" initial={false}>
										{setConfig.isPending ? (
											<motion.span
												key="saving"
												initial={{ opacity: 0, scale: 0.8 }}
												animate={{ opacity: 1, scale: 1 }}
												exit={{ opacity: 0, scale: 0.8 }}
												transition={{ duration: 0.15 }}
												className="flex items-center"
											>
												<Loader2 className="size-4 animate-spin" />
											</motion.span>
										) : justSaved ? (
											<motion.span
												key="saved"
												initial={{ opacity: 0, scale: 0.5 }}
												animate={{ opacity: 1, scale: 1 }}
												exit={{ opacity: 0, scale: 0.5 }}
												transition={{
													type: "spring",
													bounce: 0.35,
													duration: 0.4,
												}}
												className="flex items-center"
											>
												<Check className="size-4" />
											</motion.span>
										) : (
											<motion.span
												key="idle"
												initial={{ opacity: 0 }}
												animate={{ opacity: 1 }}
												exit={{ opacity: 0 }}
												transition={{ duration: 0.15 }}
											>
												保存
											</motion.span>
										)}
									</AnimatePresence>
								</Button>
								<Button
									variant="outline"
									onClick={() => setConfirmReset(true)}
									disabled={setConfig.isPending || isDefault}
									className="min-w-20"
								>
									恢复默认
								</Button>
								{setConfig.isError && (
									<span role="alert" className="text-sm text-red-500">
										{(setConfig.error as Error)?.message ?? "保存失败"}
									</span>
								)}
								{formError !== "" && (
									<span role="alert" className="text-sm text-red-500">
										{formError}
									</span>
								)}
							</div>
						</CardContent>
					</Card>
				</motion.div>
			</div>
			<ConfirmDialog
				open={confirmReset}
				onClose={() => setConfirmReset(false)}
				title="恢复默认阈值？"
				desc="温度 30°C / 湿度 80% / 光照 790"
				confirmLabel="确认恢复"
				onConfirm={resetDefaults}
			/>
		</motion.div>
	);
}
