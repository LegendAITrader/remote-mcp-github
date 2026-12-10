import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { registerActionTools } from "./tools/actions.js";
import { registerActionAdminTools } from "./tools/actions-admin.js";
import { registerAttachmentTools } from "./tools/attachments.js";
import { registerBranchTools } from "./tools/branches.js";
import { registerCommitTools } from "./tools/commits.js";
import type { OctokitFactory } from "./tools/common.js";
import { registerCopilotTools } from "./tools/copilot.js";
import { registerDiscussionTools } from "./tools/discussions.js";
import { registerFileTools } from "./tools/files.js";
import { registerGistTools } from "./tools/gists.js";
import { registerIssueTools } from "./tools/issues.js";
import { registerLabelTools } from "./tools/labels.js";
import { registerNotificationTools } from "./tools/notifications.js";
import { registerProjectTools } from "./tools/projects.js";
import { registerPullTools } from "./tools/pulls.js";
import { registerReleaseAssetTools } from "./tools/release-assets.js";
import { registerReleaseTools } from "./tools/releases.js";
import { registerRepoAutolinkTools } from "./tools/repo-autolinks.js";
import { registerRepoConfigTools } from "./tools/repo-config.js";
import { registerRepoDeployKeyTools } from "./tools/repo-deploy-keys.js";
import { registerRepoSecretTools } from "./tools/repo-secrets.js";
import { registerRepoTools } from "./tools/repos.js";
import { registerRulesetTools } from "./tools/rulesets.js";
import { registerSearchTools } from "./tools/search.js";
import { registerSecurityTools } from "./tools/security.js";
import { registerSubIssueTools } from "./tools/sub-issues.js";

// Output-shape convention: list tools render `# <Label>` + bullet-per-row;
// detail tools render `# <Entity>` heading + bulleted metadata. See
// docs/decisions/0003-tool-output-shape-list-vs-detail.md.
// Destructive tools disabled on this deployment: never registered, so they are
// neither listed nor callable.
export const DISABLED_TOOLS: ReadonlySet<string> = new Set([
	"delete_repository",
	"delete_issue",
	"delete_file",
	"delete_branch",
	"delete_label",
	"delete_release",
	"delete_gist",
	"delete_project",
	"delete_project_field",
	"set_actions_secret",
	"delete_actions_secret",
	"merge_pull_request",
]);

// registerTool is heavily overloaded/generic, so wrapping it needs casts.
/* eslint-disable @typescript-eslint/consistent-type-assertions */
const withDisabledTools = (server: McpServer): McpServer => {
	const original = server.registerTool.bind(server) as (...args: unknown[]) => unknown;
	(server as unknown as { registerTool: unknown }).registerTool = (
		name: string,
		...rest: unknown[]
	) => {
		if (DISABLED_TOOLS.has(name)) return undefined;
		return original(name, ...rest);
	};
	return server;
};
/* eslint-enable @typescript-eslint/consistent-type-assertions */

export const registerTools = (rawServer: McpServer, client: OctokitFactory): void => {
	const server = withDisabledTools(rawServer);
	registerRepoTools(server, client);
	registerRepoConfigTools(server, client);
	registerRepoDeployKeyTools(server, client);
	registerRepoAutolinkTools(server, client);
	registerCommitTools(server, client);
	registerIssueTools(server, client);
	registerLabelTools(server, client);
	registerFileTools(server, client);
	registerBranchTools(server, client);
	registerPullTools(server, client);
	registerSearchTools(server, client);
	registerActionTools(server, client);
	registerActionAdminTools(server, client);
	registerRepoSecretTools(server, client);
	registerReleaseTools(server, client);
	registerReleaseAssetTools(server, client);
	registerSecurityTools(server, client);
	registerRulesetTools(server, client);
	registerGistTools(server, client);
	registerProjectTools(server, client);
	registerDiscussionTools(server, client);
	registerAttachmentTools(server, client);
	registerCopilotTools(server, client);
	registerSubIssueTools(server, client);
	registerNotificationTools(server, client);
};
