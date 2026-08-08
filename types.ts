
import type { Endpoints } from "@octokit/types";
export type GetActionArtifactsResponse = Endpoints["GET /repos/{owner}/{repo}/actions/artifacts"]["response"]["data"];
export type ReleaseInfo = {
	tag_name: string;
	name: string;
	version: string;
	asset_path: string;
	asset_name: string;
};
export type Manifest = {
	header: {
		name: string,
		description: string,
		version: [number, number, number] | string
	},
	modules: {
		version: [number, number, number]
	}[]
};
