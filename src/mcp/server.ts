import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Octokit } from "octokit";

import { appConfigured, getInstallationToken } from "../app-token";
import { needsFooter, withFooter } from "../attribution";
import { registerTools } from "../tools";
import { MAX_TOOL_INPUT_ELEMENTS, type OctokitFactory } from "../tools/common";
import type { Props } from "../utils";

export type OctokitBuilder = (props: Props, env: Env) => Octokit;
export type ServerInstrument = (server: McpServer) => void;

export const newMcpServer = (): McpServer =>
	new McpServer(
		{ name: "remote-mcp-github", version: "0.1.0" },
		{ maxToolInputElements: MAX_TOOL_INPUT_ELEMENTS },
	);

export const createMcpServerWithTools = (
	octokit: OctokitFactory,
	instrument?: ServerInstrument,
): McpServer => {
	const server = newMcpServer();
	instrument?.(server);
	registerTools(server, octokit);
	return server;
};

/**
 * Octokit for one signed-in user (H-258). API calls run as the GitHub App
 * installation (cached token, renewed before expiry), not as the user's OAuth
 * token. Legacy grants that still carry `props.accessToken` fall back to it
 * only while the App secrets are not set on the worker.
 * - `GET /user` becomes `GET /users/<login>` (an installation token has no "me").
 * - Created issues and comments get the footer `Opened via connector by @<login>`.
 */
export const createGitHubOctokit: OctokitBuilder = (props, env) => {
	if (!appConfigured(env)) {
		if (typeof props.accessToken === "string" && props.accessToken !== "") {
			return new Octokit({ auth: props.accessToken });
		}
		throw new Error("GitHub App is not configured (GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY).");
	}
	const octokit = new Octokit();
	octokit.hook.before("request", async (options) => {
		options.headers.authorization = `token ${await getInstallationToken(env)}`;
		const method = String(options.method);
		const url = String(options.url);
		if (method === "GET" && url === "/user") {
			options.url = `/users/${props.login}`;
		} else if (needsFooter(method, url)) {
			// At this stage request parameters are still flat: `body` is the issue or comment text.
			const body: unknown = options["body"];
			options["body"] = withFooter(typeof body === "string" ? body : undefined, props.login);
		}
	});
	return octokit;
};
