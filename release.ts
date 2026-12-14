import { Octokit } from "@octokit/rest";
import { RequestError } from "@octokit/request-error";
import { CHANNEL, CREATOR } from "./branding.ts";
import type { ReleaseInfo } from "./types.ts";

const GITHUB_TOKEN = Deno.env.get("GITHUB_TOKEN");
if(!GITHUB_TOKEN) {
	throw new Error("GITHUB_TOKEN environment variable is required");
}
const GITHUB_REPOSITORY = Deno.env.get("GITHUB_REPOSITORY");
if(!GITHUB_REPOSITORY) {
	throw new Error("GITHUB_REPOSITORY environment variable is required");
}
const [owner, repo] = GITHUB_REPOSITORY.split("/");
if(!owner || !repo) {
	throw new Error("GITHUB_REPOSITORY environment variable must be in 'owner/repo' format");
}
const GITHUB_EVENT_NAME = Deno.env.get("GITHUB_EVENT_NAME");
if(!GITHUB_EVENT_NAME) {
	throw new Error("GITHUB_EVENT_NAME environment variable is missing somehow... (did github break again?!?!)");
}

const octokit = new Octokit({
	auth: GITHUB_TOKEN,
});

function sleep(millis: number): Promise<void> {
	return new Promise(res => setTimeout(res, millis));
}

// I was having issues with tags showing up duplicated (somehow) on github's UI, so I've added this just to be safe...
async function waitForTagDeletion(owner: string, repo: string, tagName: string, {
	maxAttempts = 10,
	intervalMs = 1000,
} = {}): Promise<void> {
	for(let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			await octokit.rest.git.getRef({
				owner,
				repo,
				ref: `tags/${tagName}`,
			});
			// Ref still exists, wait and try again
			console.log(`Tag ${tagName} still exists, waiting... (attempt ${attempt}/${maxAttempts})`);
			await new Promise(resolve => setTimeout(resolve, intervalMs));
		} catch(e) {
			// 404 means the ref is gone, we're done
			if(e instanceof RequestError && e.status == 404) {
				console.log(`Tag ${tagName} confirmed deleted.`);
				return;
			}
			throw e;
		}
	}
	console.error(`Tag ${tagName} still existed after ${maxAttempts} attempts`);
}

if(import.meta.main) {
	const manifestPath = `${Deno.cwd()}/dist/new_releases.json`;
	const releases: ReleaseInfo[] = JSON.parse(await Deno.readTextFile(manifestPath));
	const existingReleases = await octokit.paginate(octokit.rest.repos.listReleases, {
		owner,
		repo,
	});
	
	let publishedCount = 0;
	for(const release of releases) {
		// Replacing a published release must be explicitly requested in the manual workflow.
		const existingRelease = existingReleases.find(r => r.tag_name == release.tag_name || r.name == release.name);
		if(existingRelease) {
			if(GITHUB_EVENT_NAME !== "workflow_dispatch" || Deno.env.get("MANUAL_TRIGGER_RERELEASE") !== "true") {
				console.log(`Tag ${release.tag_name} already exists, keeping the published release.`);
				continue;
			}
			console.log(`Deleting existing release ${existingRelease.name}...`);
			await octokit.rest.repos.deleteRelease({
				owner,
				repo,
				release_id: existingRelease.id,
			});
			console.log(`Deleting existing tag ${release.tag_name}...`);
			const ref = `tags/${existingRelease.tag_name}`;
			await octokit.rest.git.deleteRef({
				owner,
				repo,
				ref,
			});
			await waitForTagDeletion(owner, repo, existingRelease.tag_name);
			await sleep(5000); // wait a bit, otherwise there can be a race condition causing it to be published as a draft: https://github.com/cli/cli/issues/8458
		}
		console.log(`Creating release for ${release.tag_name}...`);
		const notes = [
			`**Item Controls edition** by [${CREATOR}](${CHANNEL}) for GeyserIntegratedPack **v${release.version}**.`,
			"Download the **.mcpack** under Assets and open it in Minecraft Bedrock. If you already have a fixer for this version, remove the old fixer before importing.",
			"Put the fixer **above** your original [HoloPrint](https://holoprint-mc.github.io/) structure pack in Global Resources, then rejoin the server. Swing a stick in the air to move a visible hologram.",
			`This build uses the default HoloPrint 1.4.0 item controls and ten backup slots. [Installation and troubleshooting](https://github.com/${owner}/${repo}#installation)`
		].join("\n\n");
		const { data: releaseData } = await octokit.rest.repos.createRelease({
			owner,
			repo,
			tag_name: release.tag_name,
			name: release.name,
			body: notes,
		});
		
		console.log(`Uploading asset ${release.asset_name}...`);
		const fileBytes = await Deno.readFile(release.asset_path);
		await octokit.rest.repos.uploadReleaseAsset({
			owner,
			repo,
			release_id: releaseData.id,
			name: release.asset_name,
			// @ts-expect-error: Only accepts string but a Uint8Array is actually fine as well
			data: fileBytes,
		});
		
		console.log(`Successfully published release ${release.tag_name}`);
		publishedCount++;
	}
	
	console.log(`Release complete: Successfully published ${publishedCount} release${publishedCount == 1 ? "" : "s"}!`);
}
