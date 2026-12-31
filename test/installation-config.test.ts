import { beforeEach, describe, expect, it } from "vitest";

import { getInstallationToken, resetAppTokenCache } from "../src/app-token";

// #925: the installation comes from configuration; several installations are never resolved by "first in the list".
const deps = (installations: unknown[], calls: string[]) => ({
	mintJwt: async () => "jwt",
	fetchFn: Object.assign(async (url: string | URL | Request) => {
		const u = String(url);
		calls.push(u);
		if (u.endsWith("/app/installations")) return Response.json(installations);
		return Response.json({
			token: "ghs_ok",
			expires_at: new Date(Date.now() + 3600_000).toISOString(),
		});
	}, fetch),
});

describe("GitHub App installation choice (#925)", () => {
	beforeEach(() => resetAppTokenCache());

	it("uses GITHUB_APP_INSTALLATION_ID without listing installations", async () => {
		const calls: string[] = [];
		const t = await getInstallationToken(
			{ GITHUB_APP_ID: "1", GITHUB_APP_INSTALLATION_ID: "42" },
			deps([{ id: 1 }, { id: 2 }], calls),
		);
		expect(t).toBe("ghs_ok");
		expect(calls.some((u) => u.endsWith("/app/installations"))).toBe(false);
		expect(calls.some((u) => u.includes("/installations/42/access_tokens"))).toBe(true);
	});

	it("still works with exactly one installation and no setting", async () => {
		const calls: string[] = [];
		expect(await getInstallationToken({ GITHUB_APP_ID: "2" }, deps([{ id: 7 }], calls))).toBe(
			"ghs_ok",
		);
		expect(calls.some((u) => u.includes("/installations/7/access_tokens"))).toBe(true);
	});

	it("refuses to guess when there are several installations and no setting", async () => {
		const calls: string[] = [];
		await expect(
			getInstallationToken({ GITHUB_APP_ID: "3" }, deps([{ id: 1 }, { id: 2 }], calls)),
		).rejects.toThrow(/several installations/);
		expect(calls.some((u) => u.includes("access_tokens"))).toBe(false);
	});

	it("fails when there is none", async () => {
		await expect(getInstallationToken({ GITHUB_APP_ID: "4" }, deps([], []))).rejects.toThrow(
			/no installation/,
		);
	});
});
