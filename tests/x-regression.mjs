import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { DOMParser } from 'linkedom';
import feed from '../adapters/x/feed.js';
import tweet from '../adapters/x/tweet.js';

const post = (id, text, extra = '') =>
  '<article><a href="/user">@user</a><a href="/user/status/' + id + '">1h</a>' +
  '<div class="whitespace-pre-wrap" dir="auto">' + text + '</div>' + extra + '</article>';

function fixture(adapter, options, body, globals = {}) {
  const args = { ...Object.fromEntries(adapter.args.map(a => [a.name, a.default])), ...options };
  const document = new DOMParser().parseFromString('<html><body><main>' + body + '</main></body></html>', 'text/html');
  const evaluate = adapter.pipeline.find(step => step.evaluate).evaluate;
  const code = evaluate.replace('${{ JSON.stringify(args) }}', () => JSON.stringify(args));
  const window = { innerHeight: 700, scrollBy() {} };
  const context = {
    document, window, URL, location: new URL(args.url || 'https://x.com/home'),
    innerHeight: 700, scrollY: 0, scrollTo() {}, setTimeout: fn => fn(), ...globals,
  };
  return { document, run: () => vm.runInNewContext(code, context) };
}

test('X commands request active pages and use the connected Chrome UA', () => {
  for (const adapter of [tweet, feed]) {
    assert.deepEqual(adapter.browser, { active: true });
    const template = adapter.pipeline[0].navigate.headers['User-Agent'];
    assert.equal(Function('browser', 'return (' + template.slice(3, -2) + ')')({
      userAgent: 'Mozilla/5.0 HeadlessChrome/159.0.0.0 Safari/537.36',
    }), 'Mozilla/5.0 Chrome/159.0.0.0 Safari/537.36');
  }
});

test('feed keeps first-seen order across virtualized pages, deduplicates and excludes ads', async () => {
  const tab = '<div role="tab">For you</div>';
  let pages = 0;
  const { document, run } = fixture(feed, { limit: 3 }, tab +
    '<div id="rows">' + post(1, 'first') + post(2, 'second') + '</div>', {
    scrollBy() {
      pages++;
      document.getElementById('rows').innerHTML = post(2, 'duplicate') +
        '<div data-testid="placementTracking">' + post(3, 'ad') + '</div>' + post(4, 'third');
    },
  });
  document.querySelector('[role=tab]').ariaSelected = 'true';
  const result = await run();
  assert.equal(pages, 1);
  assert.deepEqual(Array.from(result, r => [r.tweetId, r.rank]), [['1', 1], ['2', 2], ['4', 3]]);
});

test('DOM mode separates numbered continuations, preserves zeroes and skips the API', async () => {
  let calls = 0;
  const { run } = fixture(tweet, { mode: 'dom', url: 'https://x.com/user/status/1',
    'include-thread': true, 'comment-limit': 1 }, post(1, '1/2 Start',
      '<button aria-label="0 likes. Like"></button>') + post(2, '2/2 End') + post(3, 'Reply'), {
    fetch() { calls++; },
  });
  const [item] = await run();
  assert.equal(calls, 0);
  assert.equal(item.likeCount, 0);
  assert.equal(item.viewCount, null);
  assert.deepEqual(Array.from(item.thread, v => v.tweetId), ['2']);
  assert.deepEqual(Array.from(item.comments, v => v.tweetId), ['3']);
  assert.equal(item.threadTruncated, false);
});

test('a hidden tab fails with an actionable CLI error instead of returning the first screen', async () => {
  const { document, run } = fixture(feed, {}, '');
  document.hidden = true;
  await assert.rejects(run(), /TAP 0.1.10/);
});
