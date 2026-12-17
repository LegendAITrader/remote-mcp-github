// Authorship stays visible although API calls run as the GitHub App (H-258).
export const attributionFooter = (login: string): string => `Opened via connector by @${login}`;

const ISSUE_CREATE = /^\/repos\/[^/]+\/[^/]+\/issues$/;
const COMMENT_CREATE = /^\/repos\/[^/]+\/[^/]+\/issues\/[^/]+\/comments$/;

export const needsFooter = (method: string, url: string): boolean => {
	if (method.toUpperCase() !== "POST") return false;
	// Request parameters are still templated here ("/repos/{owner}/{repo}/issues").
	const path = url;
	return ISSUE_CREATE.test(path) || COMMENT_CREATE.test(path);
};

export const withFooter = (body: string | undefined, login: string): string => {
	const footer = attributionFooter(login);
	return body === undefined || body === "" ? footer : `${body}\n\n${footer}`;
};
