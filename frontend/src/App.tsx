import { QueryClientProvider } from "@tanstack/react-query";
import {
	ChartLine,
	LayoutDashboard,
	type LucideIcon,
	Power,
	SlidersHorizontal,
	SquareTerminal,
} from "lucide-react";
import { AnimatePresence, MotionConfig } from "motion/react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { StatusHeader } from "@/components/StatusHeader";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarSeparator,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
	OVERVIEW_FETCH_H,
	prefetchConfig,
	prefetchDays,
	prefetchHistory,
	queryClient,
	useDeviceState,
	useHistory,
	useHistoryRange,
} from "@/lib/api";
import { SHELL_FRAME } from "@/lib/layout";
import { cn } from "@/lib/utils";
import { Control } from "@/views/Control";
import { History } from "@/views/History";
import { LoadingState, Overview, OverviewError } from "@/views/Overview";
import { PowerView } from "@/views/Power";
import { RawData } from "@/views/RawData";

type View = "overview" | "history" | "control" | "raw" | "power";

const VIEW_HASH: Record<View, string> = {
	overview: "#/",
	history: "#/history",
	control: "#/control",
	raw: "#/raw",
	power: "#/power",
};

function hashToView(): View {
	const h = window.location.hash.replace(/^#\/?/, "");
	return h === "history" || h === "control" || h === "raw" || h === "power"
		? h
		: "overview";
}

/** hash 路由（免 react-router）：#/ ↔ 总览，#/history，#/control，#/raw，后退键可用。 */

/** 侧边栏 hover/focus 预取：指针到目标视图首屏查询正好落定。原始数据吃实时轮询、电源无数据源，不预取。 */
const NAV: {
	id: View;
	label: string;
	icon: LucideIcon;
	group: string;
	prefetch?: () => void;
}[] = [
	{
		id: "overview",
		label: "总览",
		icon: LayoutDashboard,
		group: "监测",
		prefetch: () => void prefetchHistory(OVERVIEW_FETCH_H),
	},
	{
		id: "history",
		label: "历史",
		icon: ChartLine,
		group: "监测",
		prefetch: () => {
			void prefetchDays();
			void prefetchHistory(6, "");
		},
	},
	{ id: "raw", label: "原始数据", icon: SquareTerminal, group: "监测" },
	{
		id: "control",
		label: "控制",
		icon: SlidersHorizontal,
		group: "执行",
		prefetch: () => void prefetchConfig(),
	},
	{ id: "power", label: "电源", icon: Power, group: "执行" },
];

const GROUPS = ["监测", "执行"];

function AppSidebar({
	view,
	setView,
	online,
}: {
	view: View;
	setView: (v: View) => void;
	online: boolean;
}) {
	return (
		<Sidebar collapsible="icon">
			{/* 品牌进独立头块：导航组不再兼职当品牌位，侧栏上中下三段（品牌 / 导航 / 链路状态）节奏分明 */}
			<SidebarHeader className="px-3 pt-5 pb-2 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:pt-2">
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							size="lg"
							tooltip="UnoPI-HomeAIOT-Ajou.Quan"
							className="h-12 cursor-default bg-transparent hover:bg-transparent active:bg-transparent group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1!"
						>
							<img
								src="/logo.svg"
								alt="UnoPI-HomeAIOT-Ajou.Quan"
								className="size-8 shrink-0 rounded-lg group-data-[collapsible=icon]:size-6 group-data-[collapsible=icon]:rounded-md"
							/>
							<span className="text-base font-semibold tracking-tight text-ink group-data-[collapsible=icon]:hidden">
								UnoPI-HomeAIOT-Ajou.Quan
							</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>
			<SidebarContent>
				{GROUPS.map((group, i) => (
					<Fragment key={group}>
						{i > 0 && (
							<SidebarSeparator className="my-1 group-data-[collapsible=icon]:mx-3" />
						)}
						<SidebarGroup className="px-2 py-2">
							<SidebarGroupLabel className="px-3 tracking-wide text-zinc-400 group-data-[collapsible=icon]:hidden">
								{group}
							</SidebarGroupLabel>
							<SidebarGroupContent>
								<SidebarMenu>
									{NAV.filter((item) => item.group === group).map((item) => (
										<SidebarMenuItem key={item.id} className="py-1">
											<SidebarMenuButton
												isActive={view === item.id}
												onClick={() => setView(item.id)}
												tooltip={item.label}
												className="h-10 px-3"
												onMouseEnter={item.prefetch}
												onFocus={item.prefetch}
											>
												<item.icon className="size-4 shrink-0" />
												<span>{item.label}</span>
											</SidebarMenuButton>
										</SidebarMenuItem>
									))}
								</SidebarMenu>
							</SidebarGroupContent>
						</SidebarGroup>
					</Fragment>
				))}
			</SidebarContent>
			<SidebarFooter className="gap-0 border-t border-black/5 px-3 py-3">
				<p className="flex items-center gap-2 font-mono text-2xs tabular-nums text-zinc-500 group-data-[collapsible=icon]:justify-center">
					<span
						className={`size-1.5 shrink-0 rounded-full ${online ? "bg-emerald-500" : "bg-red-500"}`}
					/>
					<span className="group-data-[collapsible=icon]:hidden">
						Uno → Pi → Web
					</span>
				</p>
			</SidebarFooter>
		</Sidebar>
	);
}

function Shell() {
	const [view, setView] = useState<View>(hashToView);
	const { data, isLoading } = useDeviceState();
	// 总览 = 最近 10 分钟库点 + 1s 实时尾巴。历史页另查，不共享这个窗口。
	const live = useHistory(data);
	const { data: recent } = useHistoryRange(OVERVIEW_FETCH_H);
	const points = useMemo(() => {
		const base = recent ?? [];
		if (live.length === 0) return base;
		// 两边 t 都是 Pi 时钟（history 入库 epoch、尾巴用 state.time），无需换算。
		const seen = new Set(base.map((p) => p.t));
		const lastT = base.length > 0 ? base[base.length - 1].t : 0;
		const tail = live.filter((p) => p.t > lastT - 30000 && !seen.has(p.t));
		return tail.length > 0 ? [...base, ...tail] : base;
	}, [recent, live]);
	const online = data?.ok === true;

	useEffect(() => {
		const onHash = () => setView(hashToView());
		window.addEventListener("hashchange", onHash);
		return () => window.removeEventListener("hashchange", onHash);
	}, []);

	const go = (v: View) => {
		window.location.hash = VIEW_HASH[v];
		setView(v);
	};
	return (
		<>
			<AppSidebar view={view} setView={go} online={online} />
			<SidebarInset>
				<div className="t-canvas min-h-screen text-zinc-900 antialiased">
					<StatusHeader state={data} />
					{isLoading && !data ? (
						<main className={cn(SHELL_FRAME, "space-y-5 py-6 pb-10")}>
							<LoadingState />
						</main>
					) : !data ? (
						<main className={cn(SHELL_FRAME, "space-y-5 py-6 pb-10")}>
							<OverviewError key="err" />
						</main>
					) : (
						<main className={cn(SHELL_FRAME, "space-y-5 py-6 pb-10")}>
							{/* 门只锁总览：历史/控制走 SQLite，电源只关 Pi，原始数据看的正是 ok:false 的 null
							    ——串口断了都照常可用。data 全无（Pi 失联）才整页报错。 */}
							<AnimatePresence mode="wait">
								{view === "history" ? (
									<History key="history" />
								) : view === "control" ? (
									<Control key="control" />
								) : view === "power" ? (
									<PowerView key="power" />
								) : view === "raw" ? (
									<RawData key="raw" data={data} />
								) : !online ? (
									<OverviewError key="err" />
								) : (
									<Overview key="overview" data={data} points={points} />
								)}
							</AnimatePresence>
						</main>
					)}
				</div>
			</SidebarInset>
		</>
	);
}

export default function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<MotionConfig reducedMotion="user">
				<TooltipProvider>
					<SidebarProvider>
						<Shell />
					</SidebarProvider>
				</TooltipProvider>
			</MotionConfig>
		</QueryClientProvider>
	);
}
