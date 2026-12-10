import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "proxi3s-gas-policy",
		compatibilityDate: "2026-11-27",
		entrypoint,
		env: {
			CHAIN_ID: bindings.text("11155111"),
			ALLOWED_SELECTORS: bindings.text("0x40c10f19,0x095ea7b3,0x2229d0b4,0x00aeef8a,0x00f714ce,0x35e0a856,0xa5841194,0x544b8f79,0x423e045e,0xed4b3f1f,0x07213e6c,0x2c3435cd,0xb1a997ac,0xc7279f88,0xeb4b73bb,0x7c1d6f97,0xf3fe12c9,0x4ef88bea"),
		},
	},
});
