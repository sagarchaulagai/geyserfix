import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { ReleaseInfo, Manifest, GetActionArtifactsResponse } from "./types.ts";
import { installPlayerControls } from "./playerControls.ts";
import { CHANNEL, CREATOR } from "./branding.ts";

const UPSTREAM_REPO = "GeyserMC/GeyserIntegratedPack";

function fetchWithHeaders(url: string): Promise<Response> {
	const GITHUB_TOKEN = Deno.env.get("GITHUB_TOKEN");
	if(!GITHUB_TOKEN) {
		throw new Error("GITHUB_TOKEN is required to download GitHub artifacts. For a local build, use --file <pack.mcpack>.");
	}
	return fetch(url, {
		headers: {
			"User-Agent": "GeyserFix-Build-Script",
			"Accept": "application/vnd.github+json",
			"Authorization": `Bearer ${GITHUB_TOKEN}`,
		}
	}).then(res => {
		if(!res.ok) throw new Error(`GitHub returned HTTP ${res.status} for ${url}`);
		return res;
	});
}

async function fetchUpstreamArtifacts(): Promise<GetActionArtifactsResponse["artifacts"]> {
	const data: GetActionArtifactsResponse = await fetchWithHeaders(`https://api.github.com/repos/${UPSTREAM_REPO}/actions/artifacts?per_page=50`).then(res => res.json());
	return data.artifacts
		.filter(artifact => artifact.name == "GeyserIntegratedPack" && artifact.workflow_run?.head_branch == "master" && !artifact.expired)
		.sort((a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime());
}
async function downloadArtifactZip(artifactUrl: string): Promise<Uint8Array> {
	const res = await fetchWithHeaders(artifactUrl);
	return await res.bytes();
}

export async function processPack(mcpackBuffer: Uint8Array): Promise<{
	transformedBuffer: Uint8Array<ArrayBuffer>;
	version: string;
}> {
	const packFiles = unzipSync(mcpackBuffer);
	
	delete packFiles["entity/armor_stand.entity.json"];
	
	installPlayerControls(packFiles);

	const manifest: Manifest = JSON.parse(strFromU8(packFiles["manifest.json"]));
	let version = manifest.header.version;
	if(Array.isArray(version)) {
		version = version.join(".");
	}
	manifest.header.name = `§uHoloPrint§r Fixer for Geyser v${version} | Item Controls`;
	manifest.header.description = `§bMade by ${CREATOR}§r | ${CHANNEL}\nPlace above your HoloPrint structure pack in Global Resources. Requires GeyserIntegratedPack v${version} on the server.`;
	manifest.modules[0].version = [100, 0, 0]; // this will override the pack sent from the server
	packFiles["manifest.json"] = strToU8(JSON.stringify(manifest));
	
	const packIcon = await Deno.readFile(new URL("./pack_icon.png", import.meta.url));
	packFiles["pack_icon.png"] = packIcon;
	
	return {
		transformedBuffer: zipSync(packFiles),
		version
	};
}

if(import.meta.main) {
	const distDir = Deno.cwd() + "/dist";
	await Deno.mkdir(distDir, {
		recursive: true
	});
	
	const fileIndex = Deno.args.indexOf("--file");
	const localFile = fileIndex < 0 ? null : Deno.args[fileIndex + 1];
	if(fileIndex >= 0 && !localFile) throw new Error("Expected --file <pack.mcpack>");
	const newReleases: ReleaseInfo[] = [];
	
	if(localFile) {
		const fileBytes = await Deno.readFile(localFile);
		const { transformedBuffer, version: versionStr } = await processPack(fileBytes);
		const assetName = `HoloPrint-Fixer-for-Geyser-v${versionStr}.mcpack`;
		const assetPath = `${distDir}/${assetName}`;

		await Deno.writeFile(assetPath, transformedBuffer);
		newReleases.push({
			tag_name: `v${versionStr}`,
			name: `HoloPrint Fixer for Geyser v${versionStr}`,
			version: versionStr,
			asset_path: assetPath,
			asset_name: assetName
		});
	} else {
		const artifacts = await fetchUpstreamArtifacts();
		const byVersion = new Map<string, ReleaseInfo>();
		
		for(const artifact of artifacts) {
			const artifactZip = await downloadArtifactZip(artifact.archive_download_url);
			const unzippedArtifact = unzipSync(artifactZip);
			const mcpackFile = unzippedArtifact["GeyserIntegratedPack.mcpack"];
			if(!mcpackFile) continue;
			
			const { transformedBuffer: processedPackBuffer, version } = await processPack(mcpackFile);
			const tagName = `v${version}`;
			
			const assetName = `HoloPrint-Fixer-for-Geyser-v${version}.mcpack`;
			const assetPath = `${distDir}/${assetName}`;
			
			await Deno.writeFile(assetPath, processedPackBuffer);
			// Artifacts are oldest first. Publish the newest build of each version once.
			byVersion.set(version, {
				tag_name: tagName,
				name: `HoloPrint Fixer for Geyser v${version}`,
				version: version,
				asset_path: assetPath,
				asset_name: assetName
			});
		}
		newReleases.push(...byVersion.values());
	}
	
	await Deno.writeTextFile(`${distDir}/new_releases.json`, JSON.stringify(newReleases, null, "\t"));
	
	if(Deno.env.get("GITHUB_OUTPUT")) {
		const ghActionsCore = await import("@actions/core");
		ghActionsCore.setOutput("has_new_releases", newReleases.length > 0);
	}
	
	if(newReleases.length == 0) {
		console.log("Build complete: No new releases found.");
	} else {
		console.log(`Build complete: Found ${newReleases.length} new release${newReleases.length > 1? "s" : ""}.`);
	}
}
