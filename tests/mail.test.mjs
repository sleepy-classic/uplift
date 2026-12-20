// Uplift — the auth mail templates. Inline CSS only: no image, no font file,
// no script, and the confirmation link is always there.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const mail = path.join(root, "mail");
const read = (name) => readFile(path.join(mail, name), "utf8");

const FILES = [
  "magic-link.html",
  "confirm-signup.html",
  "password-recovery.html",
  "invite.html",
  "waitlist.html",
  "build-complete.html",
];
const SUPABASE_FILES = FILES.filter((name) => name !== "build-complete.html");
const AUTH_FILES = SUPABASE_FILES.filter((name) => name !== "waitlist.html");

test("every auth mail template exists and keeps the Supabase variables", async () => {
  for (const name of SUPABASE_FILES) {
    const html = await read(name);
    assert.match(html, /\{\{ \.Email \}\}/, `${name} needs the address`);
    assert.match(html, /\{\{ \.SiteURL \}\}/, `${name} needs the site URL`);
    assert.ok(html.length > 1500, `${name} looks empty`);
  }
  const build = await read("build-complete.html");
  assert.match(build, /\{\{ \.BuildURL \}\}/, "the build mail needs the finished page URL");
  assert.ok(build.length > 1500, "build-complete.html looks empty");
  for (const name of AUTH_FILES) {
    const html = await read(name);
    assert.match(html, /\{\{ \.ConfirmationURL \}\}/, `${name} needs the confirmation link`);
    assert.match(html, /<a href="\{\{ \.ConfirmationURL \}\}"/, `${name} needs one button`);
  }
  assert.doesNotMatch(await read("waitlist.html"), /\{\{ \.ConfirmationURL \}\}/);
});

test("the mail templates load nothing from outside", async () => {
  for (const name of FILES) {
    const html = await read(name);
    assert.doesNotMatch(html, /<img\b/i, `${name} must not use an image`);
    assert.doesNotMatch(html, /@font-face/i, `${name} must not use a font file`);
    assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)/i, `${name} must not use a web font`);
    assert.doesNotMatch(html, /\b(?:src|background)\s*=\s*["']https?:/i, `${name} loads a remote file`);
    assert.doesNotMatch(html, /url\(\s*["']?https?:/i, `${name} loads a remote file`);
    assert.doesNotMatch(html, /<script\b/i, `${name} must not run a script`);
    assert.doesNotMatch(html, /cross/i, `${name} must not use a cross`);
  }
});

test("the readme maps each file to its Supabase field", async () => {
  const readme = await readFile(path.join(mail, "README.md"), "utf8");
  for (const name of FILES) assert.ok(readme.includes(name), `README must name ${name}`);
  for (const field of ["Magic Link", "Confirm signup", "Reset password", "Invite", "Waitlist", "Build complete"]) {
    assert.ok(readme.includes(field), `README must name the ${field} field`);
  }
});
