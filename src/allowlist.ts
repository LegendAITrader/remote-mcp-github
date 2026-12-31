// GitHub logins allowed to sign in come from the Worker variable
// ALLOWED_USERNAMES (comma-separated, set in wrangler.jsonc `vars`).
// Safe fallback: a missing or empty value allows only these logins, never everyone.
// #925 (GitHub company move): the personal login is renamed and the company account takes the old name, so the
// fallback holds the old name beside the NEW login. NEW_LOGIN is the name the engineer chose on 31 Dec 2026 (see #926); MERGING THIS BRANCH DEPLOYS IT (deploy.yml runs on every push to main): merge only AFTER the rename, because until the personal account holds the name a stranger could register it
// (one line, lowercase); an empty value is ignored, never allow-all.
export const FALLBACK_USERNAME = "legendaitrader";
export const NEW_LOGIN: string = "legend-ai-server";
export const FALLBACK_USERNAMES: readonly string[] = [
	FALLBACK_USERNAME,
	NEW_LOGIN.trim().toLowerCase(),
].filter((s) => s !== "");

export const parseAllowedUsernames = (raw: string | undefined | null): ReadonlySet<string> => {
	const names = (raw ?? "")
		.split(",")
		.map((s) => s.trim().toLowerCase())
		.filter((s) => s !== "");
	return new Set(names.length > 0 ? names : FALLBACK_USERNAMES);
};

export const isAllowedUser = (raw: string | undefined | null, login: string): boolean =>
	parseAllowedUsernames(raw).has(login.trim().toLowerCase());
