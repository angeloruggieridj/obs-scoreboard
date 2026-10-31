// SPDX-License-Identifier: GPL-2.0-or-later
// Stamps the plugin manifest "Version" from a release tag.
//
// Stream Deck wants a four-part numeric version (x.y.z.w). The release tag is
// x.y.z, optionally with a -beta/-rc suffix; the numeric core becomes x.y.z.0
// (the suffix cannot be expressed in a manifest, so a prerelease and its final
// release differ only on the GitHub page).
//
// Usage: node scripts/set-version.mjs <tag> [path/to/manifest.json]
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DEFAULT_MANIFEST = "com.angeloruggieri.obs-scoreboard.sdPlugin/manifest.json";

/** Turns a release tag ("1.2.3", "v1.2.3", "1.2.3-beta1") into "1.2.3.0". Throws on anything else. */
export function toManifestVersion(tag) {
	const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-(?:beta|rc)\d*)?$/.exec(String(tag).trim());
	if (!match) {
		throw new Error(`not a release tag: '${tag}' (expected x.y.z, optionally -betaN or -rcN)`);
	}
	return `${match[1]}.${match[2]}.${match[3]}.0`;
}

/** Returns the manifest text with only its top-level "Version" value replaced. */
export function stampManifest(text, tag) {
	const version = toManifestVersion(tag);
	const re = /("Version"\s*:\s*")[^"]*(")/;
	if (!re.test(text)) {
		throw new Error('manifest has no "Version" field');
	}
	return text.replace(re, `$1${version}$2`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const [tag, path = DEFAULT_MANIFEST] = process.argv.slice(2);
	if (!tag) {
		console.error("usage: node scripts/set-version.mjs <tag> [manifest.json]");
		process.exit(2);
	}
	try {
		writeFileSync(path, stampManifest(readFileSync(path, "utf8"), tag));
		console.log(`${path}: Version -> ${toManifestVersion(tag)}`);
	} catch (error) {
		console.error(error.message);
		process.exit(1);
	}
}
