import { beforeEach, describe, expect, it } from "vitest";

import { chooseInstallation, getInstallationToken, resetAppTokenCache } from "../src/app-token";

// #932: the App may be public, so a stranger can install it. Only installations on our own accounts are used.
const inst = (id: number, login: string) => ({ id, account: { login } });
const deps = (installations: unknown[], calls: string[]) => ({
	mintJwt: async () => "jwt",
	fetchFn: Object.assign(async (url: string | URL | Request) => {
		const u = String(url);
		calls.push(u);
		if (u.endsWith("/app/installations")) return Response.json(installations);
		return Response.json({
			token: "ghs_" + u.split("/")[5],
			expires_at: new Date(Date.now() + 3600_000).toISOString(),
		});
	}, fetch),
});

describe("installation on our own account only (#932)", () => {
	beforeEach(() => resetAppTokenCache());

	it("a stranger's installation next to ours does not stop the connector", async () => {
		const calls: string[] = [];
		const t = await getInstallationToken(
			{ GITHUB_APP_ID: "11" },
			deps([inst(1, "some-stranger"), inst(2, "LegendAITrader")], calls),
		);
		expect(t).toBe("ghs_2");
		expect(calls.some((u) => u.includes("/installations/1/"))).toBe(false);
	});

	it("company first when both the company and the old personal account have it", () => {
		// after the move: company = LegendAITrader, personal = legend-ai-server
		expect(chooseInstallation([inst(5, "legend-ai-server"), inst(6, "LegendAITrader")])).toBe(6);
		expect(chooseInstallation([inst(6, "LegendAITrader"), inst(5, "legend-ai-server")])).toBe(6);
	});

	it("account names compare without case", () => {
		expect(chooseInstallation([inst(3, "legendaitrader"), inst(4, "x")])).toBe(3);
	});

	it("only a stranger's installation is refused, not used", async () => {
		const calls: string[] = [];
		await expect(
			getInstallationToken({ GITHUB_APP_ID: "12" }, deps([inst(9, "some-stranger")], calls)),
		).rejects.toThrow(/not ours/);
		expect(calls.some((u) => u.includes("access_tokens"))).toBe(false);
	});

	it("a single installation on the personal account still works (between rename and install)", () => {
		expect(chooseInstallation([inst(5, "legend-ai-server")])).toBe(5);
	});

	it("a configured installation ID still wins and nothing is listed", async () => {
		const calls: string[] = [];
		await getInstallationToken(
			{ GITHUB_APP_ID: "13", GITHUB_APP_INSTALLATION_ID: "77" },
			deps([inst(1, "some-stranger")], calls),
		);
		expect(calls.some((u) => u.endsWith("/app/installations"))).toBe(false);
	});

	it("the account list can be set; two of ours with the same account are still a stop", () => {
		expect(chooseInstallation([inst(1, "other-co"), inst(2, "LegendAITrader")], "other-co")).toBe(
			1,
		);
		expect(() =>
			chooseInstallation([inst(1, "LegendAITrader"), inst(2, "LegendAITrader")]),
		).toThrow(/several installations/);
	});

	it("entries without account info behave as before (one ok, several stop)", () => {
		expect(chooseInstallation([{ id: 7 }])).toBe(7);
		expect(() => chooseInstallation([{ id: 1 }, { id: 2 }])).toThrow(/several installations/);
		expect(() => chooseInstallation([])).toThrow(/no installation/);
	});
});
