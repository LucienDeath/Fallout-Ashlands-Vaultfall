#!/usr/bin/env node
// Ship one player release: the phone copy and the PC copy, same version.
// Players read GitHub's latest release. Names and the signing key are fixed.
// Does not print keystore passwords. Refuses a different Android signer.

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO = "LucienDeath/Fallout-Ashlands-Vaultfall";
const SIGNER = "64a6454fe4ac37a73755d13d56cba78bff72ba182708d67ed94935c20738ad0e";

const args = process.argv.slice(2).filter((arg) => arg !== "--check" && arg !== "--replace");
const check = process.argv.includes("--check");
const replace = process.argv.includes("--replace");
const [version, apk, exe] = args;

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!/^\d+\.\d+\.\d+$/.test(version || "") || !apk || !exe) {
  fail("Use: node scripts/publish-player-release.mjs 1.0.33 signed.apk game.exe [--check] [--replace]");
}

function exists(path) {
  try {
    return statSync(path).size > 0;
  } catch {
    return false;
  }
}

if (!exists(apk)) fail("The signed apk is missing.");
if (!exists(exe)) fail("The Windows exe is missing.");

const exeHead = readFileSync(exe).subarray(0, 2).toString("latin1");
if (exeHead !== "MZ") fail("That exe is not a Windows program. Both copies have to be the real files.");

function run(cmd, cmdArgs) {
  return spawnSync(cmd, cmdArgs, { encoding: "utf8" });
}

const signed = run("apksigner", ["verify", "--verbose", "--print-certs", apk]);
if (signed.status !== 0) {
  fail("apksigner could not read the apk. Install Android build-tools and put apksigner on PATH. Do not publish an unchecked file.");
}
const digest = (signed.stdout.match(/SHA-256 digest:\s*([0-9a-fA-F]+)/) || [])[1] || "";
if (digest.toLowerCase() !== SIGNER) {
  fail("This apk is not signed with the Ashen Frontier key. A phone on 1.0.32 would refuse it. Do not publish.");
}
if (!/Verified using v2 scheme \(APK Signature Scheme v2\):\s*true/.test(signed.stdout) || !/Verified using v3 scheme \(APK Signature Scheme v3\):\s*true/.test(signed.stdout)) {
  fail("The apk is not signed with v2 and v3. Do not publish.");
}

const badging = run("aapt", ["dump", "badging", apk]);
if (badging.status === 0) {
  const name = (badging.stdout.match(/versionName='([^']+)'/) || [])[1];
  const code = (badging.stdout.match(/versionCode='([^']+)'/) || [])[1];
  if (name && name !== version) fail(`The apk says version ${name}, not ${version}.`);
  const expectedCode = String(99 + Number(version.split(".")[2]));
  if (code && code !== expectedCode) fail(`The apk version code is ${code}. 1.0.${version.split(".")[2]} should be ${expectedCode}.`);
}

const tag = `v${version}`;
const listed = run("gh", ["release", "view", tag, "--repo", REPO, "--json", "tagName"]);
if (listed.status === 0 && !replace && !check) {
  fail(`${tag} is already published. Pass --replace only if Lucien says that release was wrong.`);
}

const dir = mkdtempSync(join(tmpdir(), "ashlands-ship-"));
const apkName = `AshenFrontier-${version}.apk`;
const exeName = `AshenFrontier-${version}.exe`;
copyFileSync(apk, join(dir, apkName));
copyFileSync(exe, join(dir, exeName));

if (check) {
  rmSync(dir, { recursive: true, force: true });
  console.log(`${version} matches the Ashen Frontier key. Both files are named for the same release. Nothing was uploaded.`);
  process.exit(0);
}

if (replace && listed.status === 0) {
  const removed = run("gh", ["release", "delete", tag, "--repo", REPO, "--yes", "--cleanup-tag"]);
  if (removed.status !== 0) fail(removed.stderr.trim() || "The old release could not be replaced.");
}

const notes = [
  "Phone and PC, same version.",
  "Check for Updates installs this over the copy you already have.",
  "Saves stay on the device.",
].join(" ");

const created = run("gh", [
  "release", "create", tag,
  "--repo", REPO,
  "--title", version,
  "--notes", notes,
  join(dir, apkName),
  join(dir, exeName),
]);
rmSync(dir, { recursive: true, force: true });
if (created.status !== 0) fail(created.stderr.trim() || "GitHub did not accept the release.");
console.log(`Published ${tag}. Players get it from Check for Updates.`);
