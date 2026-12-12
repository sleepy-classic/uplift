// Uplift — profile pictures. The bucket is public to read and owner-only to
// write; the page crops the picture to a square before it uploads.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const read = (file) => readFile(path.join(root, file), "utf8");

test("the avatar migration creates a public bucket with owner-only writes", async () => {
  const sql = await read("supabase/migrations/0021_upl_avatars.sql");
  assert.match(sql, /alter table public\.upl_profiles add column if not exists avatar_url text/i);
  assert.match(sql, /values \('upl-avatars', 'upl-avatars', true, 2097152/);
  assert.match(sql, /array\['image\/jpeg', 'image\/png', 'image\/webp'\]/);
  assert.match(sql, /for select using \(bucket_id = 'upl-avatars'\)/i);
  assert.match(sql, /\(storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/);
  assert.match(sql, /for insert to authenticated/i);
  assert.match(sql, /for update to authenticated/i);
  assert.match(sql, /for delete to authenticated/i);
});

test("the account page has a camera button and a square crop before upload", async () => {
  const html = await read("docs/account.html");
  const js = await read("docs/assets/js/account.js");
  assert.match(html, /data-avatar-pick/);
  assert.match(html, /data-avatar-file/);
  assert.match(html, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(html, /data-avatar-status/);
  assert.match(js, /const AVATAR_MAX = 2 \* 1024 \* 1024/);
  assert.match(js, /new Set\(\["image\/jpeg", "image\/png", "image\/webp"\]\)/);
  assert.match(js, /canvas\.width = canvas\.height = 512/);
  assert.match(js, /toBlob\(resolve, "image\/jpeg", 0\.9\)/);
  assert.match(js, /\/storage\/v1\/object\/upl-avatars\//);
  assert.match(js, /"x-upsert": "true"/);
  assert.match(js, /body: \{ avatar_url: avatarUrl \}/);
});

test("the avatar shows in the account card and in the top bar, with a letter fallback", async () => {
  const auth = await read("docs/assets/js/auth.js");
  const signin = await read("docs/assets/js/signin.js");
  const css = await read("docs/assets/css/uplift.css");
  assert.match(auth, /export function firstLetter/);
  assert.match(auth, /export function avatarSrc/);
  assert.match(signin, /avatarSrc\(row\)/);
  assert.match(signin, /upl_profiles\?select=name,avatar_url/);
  assert.match(signin, /const face = profileAvatar[\s\S]*?<img src=/);
  assert.match(signin, /auth-chip__avatar" aria-hidden="true">\$\{face\}/);
  assert.match(css, /\.auth-chip__avatar img\{[^}]*object-fit:cover/);
});
