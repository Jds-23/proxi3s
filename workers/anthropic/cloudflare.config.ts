import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "proxi3s-anthropic",
		compatibilityDate: "2026-11-27",
		entrypoint,
		env: {
			ANTHROPIC_API_KEY: bindings.secret(),
			ALLOWED_ORIGINS: bindings.text("https://colosseo.joydeepsingha68.workers.dev,https://net-hook-demo.joydeepsingha68.workers.dev"),
			MODEL_PATTERN: bindings.text("^claude-haiku-"),
			MAX_TOKENS: bindings.text("8192"),
			LIMIT: bindings.rateLimit({ namespace: "2001", simple: { limit: 30, period: 60 } }),
		},
	},
});
