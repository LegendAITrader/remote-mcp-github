import { describe, expect, it } from "vitest";

import { parseAllowedUsernames } from "../src/allowlist";
import wranglerText from "../wrangler.jsonc?raw";

// #925: the one move-day branch ships exactly these six logins in wrangler.jsonc `vars`
// (vars overwrite the Cloudflare dashboard value on every deploy).
describe("wrangler.jsonc ALLOWED_USERNAMES (move day)", () => {
	it("holds the old name, legend-ai-server and the four people, nothing else", () => {
		const m = /"ALLOWED_USERNAMES":\s*"([^"]*)"/.exec(wranglerText);
		expect(m).not.toBeNull();
		expect([...parseAllowedUsernames(m?.[1])].sort()).toEqual(
			[
				"btcyprus",
				"legend-ai-server",
				"legendaitrader",
				"tbdengineer",
				"tbdtrainer",
				"truongtrreal",
			].sort(),
		);
	});
});
