// SPDX-License-Identifier: GPL-2.0-or-later
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { stampManifest, toManifestVersion } from "./set-version.mjs";

const script = fileURLToPath(new URL("./set-version.mjs", import.meta.url));

test("a release tag becomes x.y.z.0", () => {
	assert.equal(toManifestVersion("1.2.3"), "1.2.3.0");
	assert.equal(toManifestVersion("v10.0.12"), "10.0.12.0");
});

test("a prerelease tag keeps its numeric core", () => {
	assert.equal(toManifestVersion("1.2.0-beta1"), "1.2.0.0");
	assert.equal(toManifestVersion("2.0.0-rc2"), "2.0.0.0");
});

test("anything else is refused", () => {
	for (const bad of ["", "1.2", "1.2.3.4", "latest", "1.2.3-alpha1", "1.2.3-beta1-x"]) {
		assert.throws(() => toManifestVersion(bad), /not a release tag/, bad);
	}
});

test("only the Version value changes", () => {
	const before = '{\n  "Name": "X",\n  "Version": "0.1.0.0",\n  "Author": "A"\n}\n';
	assert.equal(stampManifest(before, "1.1.0"), '{\n  "Name": "X",\n  "Version": "1.1.0.0",\n  "Author": "A"\n}\n');
});

test("a manifest without Version is refused", () => {
	assert.throws(() => stampManifest("{}", "1.0.0"), /no "Version"/);
});

test("the command line rewrites the file and fails on a bad tag", () => {
	const file = join(mkdtempSync(join(tmpdir(), "sd-version-")), "manifest.json");
	writeFileSync(file, '{"Version": "0.1.0.0"}');
	assert.equal(spawnSync(process.execPath, [script, "3.4.5", file]).status, 0);
	assert.equal(JSON.parse(readFileSync(file, "utf8")).Version, "3.4.5.0");
	assert.equal(spawnSync(process.execPath, [script, "nope", file]).status, 1);
	assert.equal(spawnSync(process.execPath, [script]).status, 2);
});
