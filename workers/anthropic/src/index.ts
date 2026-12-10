const ANTHROPIC = "https://api.anthropic.com/v1/messages";
const LOCAL_DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

function allowedOrigin(origin: string | null, allowed: string): origin is string {
	if (!origin) return false;
	if (LOCAL_DEV_ORIGIN.test(origin)) return true;
	return allowed
		.split(",")
		.map((o) => o.trim())
		.filter(Boolean)
		.includes(origin);
}

function corsHeaders(origin: string): Record<string, string> {
	return {
		"access-control-allow-origin": origin,
		"access-control-allow-methods": "POST, OPTIONS",
		"access-control-allow-headers": "content-type, x-user-key, anthropic-version, anthropic-beta",
		"access-control-max-age": "86400",
		vary: "Origin",
	};
}

const fail = (status: number, type: string, message: string) => Response.json({ type: "error", error: { type, message } }, { status });

async function messages(req: Request, env: Env) {
	const own = req.headers.get("x-user-key");
	let key = own;
	if (!key) {
		key = env.ANTHROPIC_API_KEY;
		if (!key) return fail(503, "api_error", "Proxy has no shared key. Add your own Anthropic key.");
		const { success } = await env.LIMIT.limit({ key: req.headers.get("cf-connecting-ip") ?? "unknown" });
		if (!success) return fail(429, "rate_limit_error", "Shared Claude limit reached. Wait a minute or add your own Anthropic key.");
	}
	let body: { model?: unknown; max_tokens?: number };
	try {
		body = await req.json();
	} catch {
		return new Response("bad json", { status: 400 });
	}
	if (typeof body.model !== "string" || !new RegExp(env.MODEL_PATTERN).test(body.model)) return new Response("model not allowed", { status: 400 });
	const max = Number(env.MAX_TOKENS) || 8192;
	body.max_tokens = Math.min(body.max_tokens ?? max, max);
	const headers = new Headers({
		"content-type": "application/json",
		"x-api-key": key,
		"anthropic-version": req.headers.get("anthropic-version") ?? "2023-06-01",
	});
	const beta = req.headers.get("anthropic-beta");
	if (beta) headers.set("anthropic-beta", beta);
	const res = await fetch(ANTHROPIC, { method: "POST", headers, body: JSON.stringify(body) });
	if (res.status === 401 && own) return fail(401, "authentication_error", "Your Anthropic key was rejected.");
	if (!own && (res.status === 401 || res.status === 403 || res.status === 400)) {
		const text = await res.text();
		if (res.status !== 400 || text.includes("credit balance")) {
			console.error("anthropic", res.status, text);
			return fail(402, "credit_error", "Shared Claude credit is used up. Add your own Anthropic key to keep playing.");
		}
		return new Response(text, { status: 400, headers: { "content-type": "application/json" } });
	}
	const out = new Headers(res.headers);
	for (const h of [...out.keys()]) if (h.startsWith("anthropic-") || h === "request-id") out.delete(h);
	return new Response(res.body, { status: res.status, headers: out });
}

export default {
	async fetch(req, env) {
		const { pathname } = new URL(req.url);
		if (pathname !== "/v1/messages") return new Response("not found", { status: 404 });
		const origin = req.headers.get("origin");
		if (!allowedOrigin(origin, env.ALLOWED_ORIGINS)) return new Response("origin not allowed", { status: 403 });
		const cors = corsHeaders(origin);
		if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
		if (req.method !== "POST") return new Response("method not allowed", { status: 405, headers: { ...cors, allow: "POST, OPTIONS" } });
		const res = await messages(req, env);
		const out = new Response(res.body, res);
		for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
		return out;
	},
} satisfies ExportedHandler<Env>;
