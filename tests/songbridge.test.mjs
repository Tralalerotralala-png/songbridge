// Node built-in test runner: `node --test tests/`
// No dependencies. Extracts the inline module script from index.html to (1) syntax-check it
// and (2) evaluate its pure helper functions against real inputs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1] ?? '';

/** Return the source text of a top-level `function NAME(...) { ... }` (ends at a `}` in column 0). */
function sourceOfFunction(name) {
  const start = script.indexOf(`\nfunction ${name}(`);
  assert.notEqual(start, -1, `function ${name} not found in index.html`);
  const end = script.indexOf('\n}\n', start);
  assert.notEqual(end, -1, `function ${name} has no closing brace`);
  return script.slice(start + 1, end + 2);
}

function loadFunction(name) {
  // Indirect eval in the global scope: functions reference no outer state.
  return (0, eval)(`(${sourceOfFunction(name)})`);
}

test('inline module script is valid JavaScript', () => {
  assert.ok(script.length > 5000);
  const dir = mkdtempSync(join(tmpdir(), 'songbridge-'));
  const file = join(dir, 'index.mjs');
  writeFileSync(file, script);
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('PKCE verifier is within the RFC 7636 43-128 character range', () => {
  const generateVerifier = loadFunction('generateVerifier');
  for (let i = 0; i < 25; i++) {
    const v = generateVerifier();
    assert.ok(v.length >= 43 && v.length <= 128, `verifier length ${v.length}`);
    assert.match(v, /^[A-Za-z0-9\-._~]+$/);
  }
  assert.notEqual(generateVerifier(), generateVerifier());
});

test('OAuth state is random, URL-safe and non-trivial', () => {
  const generateOAuthState = loadFunction('generateOAuthState');
  const a = generateOAuthState();
  const b = generateOAuthState();
  assert.notEqual(a, b);
  assert.ok(a.length >= 16);
  assert.match(a, /^[A-Za-z0-9\-_]+$/);
});

test('all three OAuth flows send a state parameter', () => {
  const flows = ['connectSpotify', 'connectSpotifyTarget', 'connectYoutube'];
  for (const fn of flows) {
    const src = script.slice(script.indexOf(`window.${fn} = async function`));
    const body = src.slice(0, src.indexOf('window.location.href'));
    assert.match(body, /sessionStorage\.setItem\('oauth_state'/, `${fn} stores state`);
    assert.match(body, /state:\s*oauthState/, `${fn} sends state`);
  }
  assert.match(script, /verifyOAuthState\(params\)/, 'callback verifies state');
});

test('formatDuration formats minutes and seconds', () => {
  const formatDuration = loadFunction('formatDuration');
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(61_000), '1:01');
  assert.equal(formatDuration(3_723_000), '62:03');
});

test('escHtml escapes markup characters', () => {
  const escHtml = loadFunction('escHtml');
  assert.equal(escHtml('<img src=x onerror="a&b">'), '&lt;img src=x onerror=&quot;a&amp;b&quot;&gt;');
  assert.equal(escHtml('Plain title'), 'Plain title');
});

test('csvEsc quotes fields and neutralizes formula injection', () => {
  const csvEsc = loadFunction('csvEsc');
  assert.equal(csvEsc('Title'), 'Title');
  assert.equal(csvEsc('Song, Part 2'), '"Song, Part 2"');
  assert.equal(csvEsc('He said "hi"'), '"He said ""hi"""');
  assert.equal(csvEsc('Line\nBreak'), '"Line\nBreak"');
  // Leading apostrophe neutralizes the formula; the field is quoted because it contains quotes.
  assert.equal(csvEsc('=HYPERLINK("http://x")'), `"'=HYPERLINK(""http://x"")"`);
  assert.equal(csvEsc('+1 Track'), "'+1 Track");
  assert.equal(csvEsc('-Track'), "'-Track");
  assert.equal(csvEsc('@mention'), "'@mention");
  assert.equal(csvEsc(null), '');
});

test('checkbox handler no longer double-toggles', () => {
  const input = script.match(/<input[^>]*class="song-cb"[^>]*>/)?.[0] ?? '';
  assert.ok(input.length > 0, 'song checkbox markup present');
  assert.match(input, /onchange="toggleSong\(/, 'checkbox toggles on change, not on click');
  assert.doesNotMatch(input, /onclick="[^"]*toggleSong/, 'click handler must not race the checkbox default action');
});

test('confetti is loaded from a URL that exists and is pinned with SRI', () => {
  const tag = html.match(/<script src="(https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/canvas-confetti\/[^"]+)"[^>]*>/)?.[0] ?? '';
  assert.ok(tag.length > 0);
  assert.match(tag, /integrity="sha512-[A-Za-z0-9+/=]+"/);
  assert.match(tag, /crossorigin="anonymous"/);
  assert.match(script, /typeof confetti !== 'function'/, 'showSuccess tolerates a blocked CDN');
});
