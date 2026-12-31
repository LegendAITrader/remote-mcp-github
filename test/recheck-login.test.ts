import { describe, expect, it } from "vitest";

import { recheckLogin } from "../src/mcp/recheck";

const inner = { fetch: () => new Response("inner ran") };
const call = (allowed: string | undefined, props: unknown) => {
	const env: Partial<Env> = {};
	if (allowed !== undefined) Object.assign(env, { ALLOWED_USERNAMES: allowed });
	const ctx: Pick<ExecutionContext, "props"> = { props };
	return recheckLogin(inner).fetch(
		new Request("https://x/mcp", { method: "POST" }),
		Object.assign(Object.create(null), env),
		Object.assign(Object.create(null), ctx),
	);
};

describe("every request re-checks the sign-in list (#932)", () => {
	it("a listed login passes, case-insensitively", async () => {
		const r = await call("tbdengineer,truongtrreal", { login: "TBDEngineer" });
		expect(r.status).toBe(200);
		expect(await r.text()).toBe("inner ran");
	});
	it("a login removed from the list is refused although its sign-in is still valid", async () => {
		const r = await call("truongtrreal,btcyprus", { login: "tbdengineer" });
		expect(r.status).toBe(403);
		expect(await r.text()).not.toBe("inner ran");
	});
	it.each([undefined, null, {}, { login: "" }, { login: 5 }])(
		"no usable login (%j) is refused",
		async (props) => {
			expect((await call("tbdengineer", props)).status).toBe(403);
		},
	);
	it("an empty list falls back to the built-in names, never to everyone", async () => {
		expect((await call("", { login: "stranger" })).status).toBe(403);
		expect((await call("", { login: "legendaitrader" })).status).toBe(200);
	});
});
