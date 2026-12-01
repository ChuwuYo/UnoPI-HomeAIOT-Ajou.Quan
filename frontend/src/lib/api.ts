import {
	QueryClient,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";

export interface Alarm {
	type: "tempHi" | "humHi";
	value: number;
	limit: number;
}

export interface DeviceState {
	ok: boolean;
	time: string;
	temp: number | null;
	humidity: number | null;
	light: number | null;
	btnA: number | null;
	btnB: number | null;
	led1: number | null;
	led2: number | null;
	tempMax: number | null;
	tempMin: number | null;
	mode: "auto" | "manual";
	alarms: Alarm[];
}

export interface Config {
	mode: "auto" | "manual";
	led1: 0 | 1;
	led2: 0 | 1;
	tempHi: number;
	humHi: number;
	lightThr: number;
	chase: 0 | 1;
}

export interface TempPoint {
	t: number;
	temp: number | null;
	hum: number | null;
	light: number | null;
}

export const queryClient = new QueryClient();

/** Pi 整机失联时 fetch 永不落定 → 骨架无限转；5s 掐断落定为 error，主区翻红卡。 */
const FETCH_TIMEOUT_MS = 5000;

async function fetchJson(path: string, init?: RequestInit): Promise<unknown> {
	const res = await fetch(path, {
		...init,
		signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
	});
	if (!res.ok) throw new Error(`HTTP ${res.status}`);
	return res.json();
}

async function fetchState(): Promise<DeviceState> {
	return (await fetchJson("/api/state")) as DeviceState;
}

/** 1s 轮询（固件侧变化即推，页端最坏延迟 ≈ 1 个轮询周期；2s 曲线照吃，无影响）。
 * 掉线（ok:false 或请求失败）退到 5s：Pi 失联时每个请求悬挂 5s 才掐断，
 * 若仍按 1s 发会堆出 5 个并行悬挂连接；退避后一次只悬挂 1 个。 */
export function useDeviceState() {
	return useQuery({
		queryKey: ["state"],
		queryFn: fetchState,
		refetchInterval: (query) => (query.state.data?.ok === true ? 1000 : 5000),
		retry: false,
	});
}

/** 内存滚动缓存最近 240 点（1s 轮询 ≈ 4 分钟），刷新即失；历史视图另走 /api/history。
 * t 用 Pi 的 state.time，与 /api/history 同一时钟（Pi NTP）。浏览器钟可能偏几十秒，
 * Date.now() 会把实时尾巴整段丢出持久点窗口。 */
export function useHistory(state: DeviceState | undefined): TempPoint[] {
	const [points, setPoints] = useState<TempPoint[]>([]);
	useEffect(() => {
		if (!state?.ok) return;
		const t = Date.parse(state.time);
		if (Number.isNaN(t)) return;
		setPoints((prev) => [
			...prev.slice(-239),
			{
				t,
				temp: state.temp,
				hum: state.humidity,
				light: state.light,
			},
		]);
	}, [state]);
	return points;
}

export interface HistoryPoint {
	t: number;
	temp: number | null;
	hum: number | null;
	light: number | null;
}

function historyKey(hours: number, day?: string) {
	return ["history", hours, day ?? ""] as const;
}

async function fetchHistory(
	hours: number,
	day?: string,
): Promise<HistoryPoint[]> {
	const q = day ? `day=${day}` : `hours=${hours}`;
	return ((await fetchJson(`/api/history?${q}`)) as { points: HistoryPoint[] })
		.points;
}

/** 行 hover 预取：第一次点某天等于缓存命中，避免点击当帧才下载+重绘。 */
export function prefetchHistory(hours: number, day?: string) {
	return queryClient.prefetchQuery({
		queryKey: historyKey(hours, day),
		queryFn: () => fetchHistory(hours, day),
	});
}

/** 总览曲线窗口：最近 10 分钟。整天/半小时轴上 1 秒几乎看不见。历史页不走这个常量。 */
export const OVERVIEW_WINDOW_H = 10 / 60;
/** 多取 1 分钟，左边界插值才有窗外出点，线头不会每 10 秒跳一下。 */
export const OVERVIEW_FETCH_H = 11 / 60;

/** 持久历史（backend 10s 采样，范围切换时重取，30s 后台刷新）。 */
export function useHistoryRange(hours: number, day?: string) {
	return useQuery({
		queryKey: historyKey(hours, day),
		queryFn: () => fetchHistory(hours, day),
		refetchInterval: day ? 10000 : 30000,
		retry: false,
		placeholderData: (prev) => prev,
	});
}

export interface DayRow {
	day: string;
	n: number;
	tMax: number | null;
	tMin: number | null;
	tAvg: number | null;
	hAvg: number | null;
}

async function fetchDays(): Promise<DayRow[]> {
	return ((await fetchJson("/api/days")) as { days: DayRow[] }).days;
}

export function useDays() {
	return useQuery({
		queryKey: ["days"],
		queryFn: fetchDays,
		refetchInterval: 60000,
		retry: false,
	});
}

/** 侧边栏 hover 预取：进历史页首屏直接命中缓存。 */
export function prefetchDays() {
	return queryClient.prefetchQuery({ queryKey: ["days"], queryFn: fetchDays });
}

async function fetchConfig(): Promise<Config> {
	return (await fetchJson("/api/config")) as Config;
}

export function useConfig() {
	return useQuery({
		queryKey: ["config"],
		queryFn: fetchConfig,
		retry: false,
	});
}

/** 侧边栏 hover 预取：进控制页表单直接是数，不闪骨架。 */
export function prefetchConfig() {
	return queryClient.prefetchQuery({
		queryKey: ["config"],
		queryFn: fetchConfig,
	});
}

/** 当地日期 YYYY-MM-DD（总览当天持久点 + 历史日视图 + 侧边栏预取共用）。 */
export function todayStr(): string {
	return new Date().toLocaleDateString("sv-SE");
}

/** 网页关机：发完 Pi 就停，不做失效处理（页面跟着一起死）。关机响应不需要超时掐断。 */
export function useShutdown() {
	return useMutation({
		mutationFn: async () => {
			const res = await fetch("/api/shutdown", { method: "POST" });
			const body = await res.json();
			if (!body.ok) throw new Error(body.error ?? "关机失败");
		},
		retry: false,
	});
}

export function useSetConfig() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: async (patch: Partial<Config>) => {
			const body = (await fetchJson("/api/config", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(patch),
			})) as { ok: boolean; error?: string } & Config;
			if (!body.ok) throw new Error(body.error ?? "保存失败");
			return body as Config;
		},
		onSuccess: () => {
			client.invalidateQueries({ queryKey: ["config"] });
			client.invalidateQueries({ queryKey: ["state"] });
		},
	});
}
