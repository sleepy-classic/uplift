// Uplift — URL guard tests. The guard must fail on localhost and 169.254.169.254.
import test from "node:test";
import assert from "node:assert/strict";
import { validateTargetUrl, isBlockedHost } from "../shared/urlguard.js";

test("localhost, loopback and link-local addresses are refused", () => {
  for (const input of [
    "localhost",
    "http://localhost:3000",
    "https://LOCALHOST/admin",
    "127.0.0.1",
    "http://127.0.0.1:8080/",
    "http://127.1.2.3",
    "169.254.169.254",
    "http://169.254.169.254/latest/meta-data/",
    "169.254.1.1",
    "10.0.0.5",
    "http://10.10.10.10",
    "192.168.0.1",
    "http://192.168.1.4:5432",
    "172.16.0.1",
    "172.31.255.255",
    "0.0.0.0",
    "[::1]",
    "http://[::1]:8787",
    "http://[fd00::1]/",
    "http://[fe80::1]/",
    "printer.local",
    "http://intranet/",
    "http://metadata.google.internal/",
    "http://user:pass@example.com/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "ftp://example.com",
    "http://0x7f.0.0.1/",
  ]) {
    const result = validateTargetUrl(input);
    assert.equal(result.ok, false, `${input} must be refused`);
    assert.ok(result.message.length > 10, `${input} needs a clear message`);
  }
});

test("169.254.169.254 is refused with a private-network message", () => {
  const result = validateTargetUrl("169.254.169.254");
  assert.equal(result.ok, false);
  assert.equal(result.code, "PRIVATE_ADDRESS");
  assert.match(result.message, /private network/i);
});

test("public addresses pass and get https when no scheme is given", () => {
  assert.equal(validateTargetUrl("example.com").url, "https://example.com/");
  assert.equal(validateTargetUrl("https://www.example.com/shop?a=1").ok, true);
  assert.equal(validateTargetUrl("http://example.com").ok, true);
  assert.equal(validateTargetUrl("  my-shop.de  ").url, "https://my-shop.de/");
  assert.equal(validateTargetUrl("sub.domain.co.uk/path").url, "https://sub.domain.co.uk/path");
});

test("hashes are dropped so the same page is audited once", () => {
  assert.equal(validateTargetUrl("https://example.com/a#top").url, "https://example.com/a");
});

test("empty input and nonsense get a plain message", () => {
  for (const input of ["", "   ", "http://", "http://[", "a".repeat(3000)]) {
    const result = validateTargetUrl(input);
    assert.equal(result.ok, false);
    assert.ok(result.message.length > 10);
  }
});

test("blocked host helper is direct", () => {
  assert.equal(isBlockedHost("169.254.169.254"), true);
  assert.equal(isBlockedHost("localhost"), true);
  assert.equal(isBlockedHost("10.1.2.3"), true);
  assert.equal(isBlockedHost("172.20.0.1"), true);
  assert.equal(isBlockedHost("example.com"), false);
  assert.equal(isBlockedHost("8.8.8.8"), false);
});
