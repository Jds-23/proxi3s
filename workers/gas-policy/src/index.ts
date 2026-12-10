import { decodeAbiParameters, decodeFunctionData, hexToBigInt, parseAbi, sliceHex, type Hex } from "viem";

const kernel = parseAbi(["function execute(bytes32 mode, bytes executionCalldata)"]);

type Inner = { value: bigint; data: Hex };

function inner(callData: Hex): Inner[] {
	const { args } = decodeFunctionData({ abi: kernel, data: callData });
	const [mode, exec] = args;
	const callType = sliceHex(mode, 0, 1);
	const execType = sliceHex(mode, 1, 2);
	if (execType !== "0x00") throw new Error("exec type");
	if (callType === "0x00") return [{ value: hexToBigInt(sliceHex(exec, 20, 52)), data: sliceHex(exec, 52) }];
	if (callType === "0x01") {
		const [calls] = decodeAbiParameters([{ type: "tuple[]", components: [{ type: "address" }, { type: "uint256" }, { type: "bytes" }] }], exec);
		return calls.map(([, value, data]) => ({ value, data }));
	}
	throw new Error("call type");
}

function sponsor(env: Env, body: { chainId?: number | string; userOp?: { callData?: Hex } }): boolean {
	if (Number(body.chainId) !== Number(env.CHAIN_ID) || !body.userOp?.callData) return false;
	const allowed = new Set(env.ALLOWED_SELECTORS.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
	const calls = inner(body.userOp.callData);
	return calls.length > 0 && calls.every((c) => c.value === 0n && c.data.length >= 10 && allowed.has(c.data.slice(0, 10).toLowerCase()));
}

export default {
	async fetch(req, env): Promise<Response> {
		if (req.method !== "POST") return new Response("proxi3s gas policy");
		let proceed = false;
		try {
			proceed = sponsor(env, await req.json());
		} catch {}
		return Response.json({ proceed, logicalOperator: "or" });
	},
} satisfies ExportedHandler<Env>;
