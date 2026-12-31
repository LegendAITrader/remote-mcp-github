import { describe, expect, it } from "vitest";

import {
	FALLBACK_USERNAMES,
	isAllowedUser,
	NEW_LOGIN,
	parseAllowedUsernames,
} from "../src/allowlist";

describe("allowlist", () => {
	it("parses, trims and lowercases a comma-separated list", () => {
		expect([...parseAllowedUsernames(" LegendAITrader , TBDEngineer ,, ")]).toEqual([
			"legendaitrader",
			"tbdengineer",
		]);
	});

	it("allows listed logins case-insensitively and denies others", () => {
		const raw = "legendaitrader,tbdengineer";
		expect(isAllowedUser(raw, "TBDEngineer")).toBe(true);
		expect(isAllowedUser(raw, "someone-else")).toBe(false);
	});

	it.each([undefined, null, "", "  ", ",,"])("falls back to legendaitrader only for %j", (raw) => {
		expect(isAllowedUser(raw, "legendaitrader")).toBe(true);
		expect(isAllowedUser(raw, "tbdengineer")).toBe(false);
		expect(isAllowedUser(raw, "anyone")).toBe(false);
	});

	it("keeps the old login in the fallback and never lets an empty NEW_LOGIN allow everyone (#925)", () => {
		expect(FALLBACK_USERNAMES).toContain("legendaitrader");
		expect(FALLBACK_USERNAMES).not.toContain("");
		expect(isAllowedUser("", "")).toBe(false);
	});

	it("accepts the old and a new login together in the variable (#925)", () => {
		const raw = "legendaitrader,legend-server-new,tbdengineer,btcyprus";
		expect(isAllowedUser(raw, "Legend-Server-New")).toBe(true);
		expect(isAllowedUser(raw, "legendaitrader")).toBe(true);
		expect(isAllowedUser(raw, "stranger")).toBe(false);
	});

	it("fallback holds the chosen new login, lowercase, beside the old one (#925)", () => {
		expect(NEW_LOGIN).toBe("legend-ai-server");
		expect(FALLBACK_USERNAMES).toEqual(["legendaitrader", "legend-ai-server"]);
		expect(isAllowedUser("", "Legend-AI-Server")).toBe(true);
		expect(isAllowedUser("", "legend-ai-serve")).toBe(false);
	});
});
