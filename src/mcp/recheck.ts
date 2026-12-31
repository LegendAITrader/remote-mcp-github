import { isAllowedUser } from "../allowlist";
import type { FetchHandler } from "./body-limit";

// #932: the sign-in list (ALLOWED_USERNAMES) used to be checked only at sign-in (/callback), and a sign-in
// renews itself for 30 days. Removing a login from the list therefore did not stop an existing sign-in.
// This wrapper checks the signed-in login (ctx.props.login, set by the connector itself) against the
// CURRENT list on EVERY request to /mcp and /sse, before any tool runs. Fails closed: no login = 403.
const forbidden = (): Response =>
	new Response("Forbidden: this GitHub account is no longer allowed on this server.", {
		status: 403,
		headers: { "content-type": "text/plain" },
	});

const loginOf = (props: unknown): string => {
	if (typeof props === "object" && props !== null && "login" in props) {
		const l: unknown = props.login;
		if (typeof l === "string") return l;
	}
	return "";
};

export const recheckLogin = (inner: FetchHandler): FetchHandler => ({
	fetch: (request, env, ctx) => {
		const login = loginOf(ctx.props);
		if (login === "" || !isAllowedUser(env.ALLOWED_USERNAMES, login)) return forbidden();
		return inner.fetch(request, env, ctx);
	},
});
