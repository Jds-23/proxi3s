import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "proxi3s-zerodev",
		compatibilityDate: "2026-11-27",
		entrypoint,
		env: {
			ZERODEV_PROJECT_IDS: bindings.secret(),
			ALLOWED_ORIGINS: bindings.text("https://colosseo.joydeepsingha68.workers.dev,https://net-hook-demo.joydeepsingha68.workers.dev"),
			SUPPORTED_CHAINS: bindings.text("1301,11155111"),
			RATE_LIMITER: bindings.rateLimit({ namespace: "2002", simple: { limit: 300, period: 60 } }),
		},
	},
});
