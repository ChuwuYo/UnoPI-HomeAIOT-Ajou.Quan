import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
// 本机 dev：/api 代理到树莓派（VITE_PI 覆盖，默认当前 IP）；生产包由 FastAPI StaticFiles 同源托管，无需代理
export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");
	return {
		plugins: [react(), tailwindcss()],
		resolve: {
			alias: {
				"@": path.resolve(import.meta.dirname, "./src"),
			},
		},
		server: {
			proxy: {
				"/api": {
					target: env.VITE_PI ?? "http://192.168.0.43:8000",
					changeOrigin: true,
					// 注意：这里故意不设 timeout/proxyTimeout——已实测 vite 8 的
					// proxyMiddleware 调 proxy.web(req, res, {}) 时传的是空对象，
					// 分项代理的超时配置不会被转交，写了也不生效。Pi 失联的 5s
					// 掐断由浏览器端 AbortSignal.timeout 负责（见 lib/api.ts）。
				},
			},
		},
	};
});
