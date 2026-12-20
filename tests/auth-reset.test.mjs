// Uplift — account forms tell the truth and anyone can set a password.
// The reset link returns to /reset, and updateUser saves the first password
// for an account that started with Google or a magic link.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadAllLanguages, tFor } from "../docs/assets/js/i18n.js";

await loadAllLanguages();

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

test("the sign-in dialog names the existing email and offers both ways out", async () => {
  const js = await read("docs/assets/js/signin.js");
  assert.equal(tFor("signin.errorExisting", "en"), "This email already has an account. Sign in or set a password.");
  assert.equal(tFor("signin.errorExisting", "de"), "Diese E-Mail hat schon ein Konto. Melden Sie sich an oder setzen Sie ein Passwort.");
  assert.equal(tFor("signin.errorWrongPassword", "en"), "Wrong password. Try again or use Set a password.");
  assert.equal(tFor("signin.errorWrongPassword", "de"), "Falsches Passwort. Versuchen Sie es erneut oder setzen Sie ein Passwort.");
  assert.equal(tFor("signin.actionSignIn", "en"), "Sign in");
  assert.equal(tFor("signin.actionReset", "en"), "Set a password");
  assert.match(js, /data-signin-action-signin/);
  assert.match(js, /data-signin-action-reset/);
  assert.match(js, /showActions\(\{ signIn: true, reset: true \}\)/);
  assert.match(js, /showActions\(\{ reset: true \}\)/);
});

test("no raw Supabase message reaches the screen", async () => {
  for (const file of ["docs/assets/js/signin.js", "docs/assets/js/account.js"]) {
    const js = await read(file);
    assert.doesNotMatch(js, /return message \|\|/);
    assert.doesNotMatch(js, /return error\?\.message/);
  }
});

test("resetPasswordForEmail and updatePassword use the real endpoints", async () => {
  const auth = await read("docs/assets/js/auth.js");
  const config = await read("docs/assets/js/config.js");
  assert.match(config, /SITE_URL = "https:\/\/uplift-nro00c\.freebuff\.site"/);
  assert.match(auth, /resetRedirectTo\(\)/);
  assert.match(auth, /`\$\{SITE_URL\}\/reset`/);
  assert.match(auth, /`\/recover\?redirect_to=\$\{encodeURIComponent\(resetRedirectTo\(\)\)\}`/);
  assert.match(auth, /method: "PUT"/);
  assert.match(auth, /body: \{ password \}/);
});

test("a recovery link on any page goes to /reset", async () => {
  const js = await read("docs/assets/js/signin.js");
  assert.match(js, /function isRecoveryLink\(\)/);
  assert.match(js, /type=recovery/);
  assert.match(js, /location\.replace\(`\/reset\$\{location\.hash\}`\)/);
});

test("the reset page takes a new password and the worker serves /reset", async () => {
  const html = await read("docs/reset.html");
  const js = await read("docs/assets/js/reset.js");
  const worker = await read("worker/index.js");
  assert.match(html, /id="reset-password"/);
  assert.match(html, /id="reset-confirm"/);
  assert.match(html, /data-reset-form/);
  assert.match(js, /captureHashSession\(\)/);
  assert.match(js, /updatePassword\(\{ password \}\)/);
  assert.match(js, /resetPasswordForEmail\(\{ email \}\)/);
  assert.match(js, /await signOut\(\)/);
  assert.match(worker, /url\.pathname === "\/reset"/);
  assert.match(worker, /"\/reset\.html"/);
});

test("the account page offers the same two actions", async () => {
  const html = await read("docs/account.html");
  const js = await read("docs/assets/js/account.js");
  assert.match(html, /data-auth-action-signin/);
  assert.match(html, /data-auth-action-reset/);
  assert.match(js, /onResetPassword/);
  assert.match(js, /resetPasswordForEmail\(\{ email \}\)/);
  assert.equal(tFor("account.errorExisting", "en"), "This email already has an account. Sign in or set a password.");
  assert.equal(tFor("account.errorWrongPassword", "en"), "Wrong password. Try again or use Set a password.");
});
