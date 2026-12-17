import { createAppAuth } from "@octokit/auth-app";

// GitHub App installation token for API calls (H-258). The user's GitHub OAuth
// login is used only to check ALLOWED_USERNAMES; every API call runs as the
// `legend-ai-connector` App, so one user's new sign-in can never invalidate
// another sign-in's GitHub credential.

export type AppEnv = {
	GITHUB_APP_ID?: string;
	GITHUB_APP_PRIVATE_KEY?: string;
	/** Optional: skips the installation lookup. Not a secret. */
	GITHUB_APP_INSTALLATION_ID?: string;
};

export type AppTokenDeps = {
	fetchFn?: typeof fetch;
	now?: () => number;
	mintJwt?: (appId: string, privateKey: string) => Promise<string>;
};

type Cached = { token: string; expiresAtMs: number };

/** Renew this long before the 1-hour expiry. */
export const RENEW_MARGIN_MS = 5 * 60 * 1000;

const cache = new Map<string, Cached>();
const inflight = new Map<string, Promise<Cached>>();
const installationIds = new Map<string, string>();

export const resetAppTokenCache = (): void => {
	cache.clear();
	inflight.clear();
	installationIds.clear();
};

export const appConfigured = (env: AppEnv): boolean =>
	typeof env.GITHUB_APP_ID === "string" &&
	env.GITHUB_APP_ID !== "" &&
	typeof env.GITHUB_APP_PRIVATE_KEY === "string" &&
	env.GITHUB_APP_PRIVATE_KEY !== "";

const defaultMintJwt = async (appId: string, privateKey: string): Promise<string> => {
	const auth = await createAppAuth({ appId, privateKey })({ type: "app" });
	return auth.token;
};

const api = async (
	fetchFn: typeof fetch,
	path: string,
	jwt: string,
	method: "GET" | "POST",
): Promise<unknown> => {
	const res = await fetchFn(`https://api.github.com${path}`, {
		method,
		headers: {
			accept: "application/vnd.github+json",
			authorization: `Bearer ${jwt}`,
			"user-agent": "remote-mcp-github",
			"x-github-api-version": "2022-11-28",
		},
	});
	if (!res.ok) throw new Error(`GitHub App request ${method} ${path} failed: ${res.status}`);
	return res.json();
};

const mint = async (
	env: AppEnv,
	{ fetchFn = fetch, now = Date.now, mintJwt = defaultMintJwt }: AppTokenDeps,
): Promise<Cached> => {
	const appId = env.GITHUB_APP_ID ?? "";
	const jwt = await mintJwt(appId, env.GITHUB_APP_PRIVATE_KEY ?? "");
	let installationId = env.GITHUB_APP_INSTALLATION_ID ?? installationIds.get(appId);
	if (installationId === undefined || installationId === "") {
		const list = await api(fetchFn, "/app/installations", jwt, "GET");
		const first: unknown = Array.isArray(list) ? list[0] : undefined;
		const id = typeof first === "object" && first !== null && "id" in first ? first.id : undefined;
		if (typeof id !== "number") throw new Error("GitHub App has no installation");
		installationId = String(id);
		installationIds.set(appId, installationId);
	}
	const body = await api(
		fetchFn,
		`/app/installations/${installationId}/access_tokens`,
		jwt,
		"POST",
	);
	const token =
		typeof body === "object" && body !== null && "token" in body ? body.token : undefined;
	const expires =
		typeof body === "object" && body !== null && "expires_at" in body ? body.expires_at : undefined;
	if (typeof token !== "string" || typeof expires !== "string") {
		throw new Error("GitHub App token response was malformed");
	}
	const expiresAtMs = Date.parse(expires);
	return {
		token,
		expiresAtMs: Number.isNaN(expiresAtMs) ? now() + 3600_000 : expiresAtMs,
	};
};

/** Cached installation token, renewed when under RENEW_MARGIN_MS from expiry. */
export const getInstallationToken = async (
	env: AppEnv,
	deps: AppTokenDeps = {},
): Promise<string> => {
	const now = deps.now ?? Date.now;
	const key = env.GITHUB_APP_ID ?? "";
	const hit = cache.get(key);
	if (hit !== undefined && hit.expiresAtMs - now() > RENEW_MARGIN_MS) return hit.token;
	let pending = inflight.get(key);
	if (pending === undefined) {
		pending = mint(env, deps)
			.then((fresh) => {
				cache.set(key, fresh);
				return fresh;
			})
			.finally(() => inflight.delete(key));
		inflight.set(key, pending);
	}
	return (await pending).token;
};

declare global {
	// Secrets set with `wrangler secret put` (not in worker-configuration.d.ts).
	// eslint-disable-next-line @typescript-eslint/no-empty-object-type
	interface Env extends AppEnv {}
}
