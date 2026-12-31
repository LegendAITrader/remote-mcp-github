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

describe("stale remembered installation (#925)", () => {
	beforeEach(() => resetAppTokenCache());

	it("looks again once when the remembered installation stopped working", async () => {
		let list = [{ id: 7 }];
		const calls: string[] = [];
		const fetchFn = Object.assign(async (url: string | URL | Request) => {
			const u = String(url);
			calls.push(u);
			if (u.endsWith("/app/installations")) return Response.json(list);
			if (u.includes("/installations/7/access_tokens") && list[0]?.id !== 7)
				return new Response("gone", { status: 404 });
			return Response.json({ token: "ghs_" + u.split("/")[5], expires_at: "2000-01-01T00:00:00Z" });
		}, fetch);
		const d = { mintJwt: async () => "jwt", fetchFn, now: () => Date.parse("2030-01-01") };
		expect(await getInstallationToken({ GITHUB_APP_ID: "9" }, d)).toBe("ghs_7");
		list = [{ id: 8 }];
		expect(await getInstallationToken({ GITHUB_APP_ID: "9" }, d)).toBe("ghs_8");
	});

	it("never replaces a configured installation", async () => {
		const fetchFn = Object.assign(
			async (url: string | URL | Request) =>
				String(url).endsWith("/app/installations")
					? Response.json([{ id: 8 }])
					: new Response("gone", { status: 404 }),
			fetch,
		);
		await expect(
			getInstallationToken(
				{ GITHUB_APP_ID: "10", GITHUB_APP_INSTALLATION_ID: "7" },
				{ mintJwt: async () => "jwt", fetchFn },
			),
		).rejects.toThrow(/404/);
	});
});
