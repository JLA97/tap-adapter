import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import adapter from '../adapters/linuxdo/newsflash.js';

const page = (ids, next) => ({
  body: JSON.stringify({ topic_list: {
    more_topics_url: next && '/c/news/34?order=created&page=' + next,
    topics: ids.map(id => ({
      id, title: '题目 ' + id, category_id: 34, tags: [{ name: '新闻' }],
      created_at: new Date(1700000000000 + id * 1000).toISOString(),
      views: 18, posts_count: 4, like_count: 3,
    })),
  } }),
});
const html = (status, title) => ({ status, title, type: 'text/html', body: '<title>' + title + '</title>' });
const range = (top, size) => Array.from({length: size}, (_, i) => top - i);

// Exercise the real evaluate template, including its timer schedule, without a browser.
function run(inputs, limit = 60, start = 0) {
  const calls = [], waits = [];
  const render = src => src.replace(/\$\{\{(.+?)\}\}/g, (_, expr) =>
    Function('args', 'return (' + expr + ')')({ limit, page: start }));
  let location, doc;
  function request(url) {
    calls.push(Number(new URL(url).searchParams.get('page') || 0));
    const data = inputs[calls.length - 1];
    assert.ok(data, 'unexpected page ' + url);
    if (data instanceof Error) throw data;
    return { status: 200, type: 'application/json', url, ...data };
  }
  function evaluate(code) {
    return vm.runInNewContext(render(code), {
      URL, location, AbortSignal,
      performance: { getEntriesByType: () => [{ responseStatus: doc.status }] },
      document: {
        contentType: doc.type, title: doc.title, body: { innerText: doc.body },
        querySelector: () => doc.type === 'application/json' ? { textContent: doc.body } : null,
      },
      setTimeout: (fn, ms) => { waits.push(ms); fn(); },
      fetch: async url => {
        const res = request(url);
        return { ...res, headers: new Headers({ 'content-type': res.type + '; charset=utf-8', ...res.headers }),
          text: async () => res.body };
      },
    });
  }
  async function steps(pipeline) {
    let data;
    for (const step of pipeline) {
      if (step.navigate) {
        location = new URL(render(step.navigate.url ?? step.navigate));
        doc = location.href === 'about:blank' ? {} : request(location.href);
      } else if (step.evaluate) data = await evaluate(step.evaluate);
      else if (step.foreach) {
        assert.equal(step.foreach.concurrency, 1);
        for (const _ of data) await steps(step.foreach.steps);
      } else if (step.limit) data = data.slice(0, Number(render(step.limit)));
      else assert.fail('unexpected step');
    }
    return data;
  }
  const result = steps(adapter.pipeline).then(rows => JSON.parse(JSON.stringify(rows)));
  return { result, calls, waits };
}

test('overlap at the 30th topic triggers a third page for 60 unique topics', async () => {
  const { result, calls, waits } = run([page(range(90,30),1), page(range(61,30),2), page([31,30],3)]);
  const rows = await result;
  assert.deepEqual(rows.map(t => t.id), range(90,60));
  assert.deepEqual(calls, [0,1,2]);
  assert.deepEqual(waits, [15000,15000]);
  assert.deepEqual(Object.keys(rows[0]).sort(), Object.keys(adapter.output.fields).sort());
  assert.deepEqual(rows[0].tags, ['新闻']);
  assert.equal(rows[0].replyCount, 3);
});

test('stop at limit or confirmed end, honoring nonzero starting page', async () => {
  const first = run([page([5,4,3],3)], 2, 2);
  assert.equal((await first.result).length, 2);
  assert.deepEqual(first.calls, [2]);
  const last = run([page([5,4],3),page([4,3])], 60, 2);
  assert.deepEqual((await last.result).map(t => t.id), [5,4,3]);
  assert.deepEqual(last.calls, [2,3]);
});

test('retry only the failing page and preserve earlier rows', async () => {
  const { result, calls, waits } = run([page([5],1), html(502,'Bad gateway'), html(503,'Unavailable'), page([4])]);
  assert.deepEqual((await result).map(t => t.id), [5,4]);
  assert.deepEqual(calls, [0,1,1,1]);
  assert.deepEqual(waits, [15000,15000,30000]);
});

test('persistent 502 identifies the failing page, status, title and prior progress', async () => {
  const error = html(502,'Bad gateway');
  const { result, calls } = run([page([7],3),error,error,error], 60, 2);
  await assert.rejects(result, /page=3 HTTP 502 text\/html 标题=Bad gateway 已取 1 条.*重试 2 次/);
  assert.deepEqual(calls, [2,3,3,3]);
});

test('initial 504 and 502 recover on the same page', async () => {
  const { result, calls } = run([html(504,'Gateway timeout'),html(502,'Bad gateway'),page([4])], 3, 2);
  assert.equal((await result)[0].id, 4);
  assert.deepEqual(calls, [2,2,2]);
});

for (const [status, title, error] of [[403,'Just a moment...',/人机验证/], [503,'安全验证',/人机验证/],
  [401,'Unauthorized',/登录/], [403,'Forbidden',/访问被拒绝/], [429,'Too many requests',/请求受限/],
  [200,'Unexpected',/分类 JSON/]]) {
  test('stop immediately on ' + status + ' ' + title, async () => {
    const {result, waits} = run([html(status,title)]);
    await assert.rejects(result,error);
    assert.deepEqual(waits,[]);
  });
}

test('stop on challenge response header even during gateway errors', async () => {
  const { result, calls } = run([page([2],1),{...html(503,'Wait'),headers:{'cf-mitigated':'challenge'}}]);
  await assert.rejects(result,/人机验证/);
  assert.deepEqual(calls,[0,1]);
});

test('do not pass broken pages off as complete', async () => {
  await assert.rejects(run([page([3],2)]).result, /页码异常/);
  await assert.rejects(run([page([3],1),page([3],2),page([3],3)]).result, /没有返回新主题/);
  await assert.rejects(run([{body:'{'}]).result, /解析失败/);
  await assert.rejects(run([{body:'{}'}]).result, /缺少/);
  await assert.rejects(run([{body:page([3]).body.replace('"views":18','"views":null')}]).result, /主题字段异常/);
});

test('one fully overlapping page is tolerated', async () => {
  const { result } = run([page([3],1),page([3],2),page([2])]);
  assert.deepEqual((await result).map(t => t.id), [3,2]);
});

test('fetch failure does not lose progress or restart from page zero', async () => {
  const { result, calls } = run([page([3],1),new TypeError(),page([2])]);
  assert.equal((await result).length, 2);
  assert.deepEqual(calls,[0,1,1]);
});

test('persistent initial gateway error has a bounded backoff', async () => {
  const error = html(502,'Something went wrong');
  const { result, calls, waits } = run([error,error,error]);
  await assert.rejects(result, /page=0 HTTP 502 text\/html 标题=Something went wrong.*重试 2 次/);
  assert.deepEqual(calls,[0,0,0]);
  assert.deepEqual(waits,[15000,30000]);
});

for (const limit of [3, 30, 40]) {
  test('limit ' + limit + ' reads only required pages', async () => {
    const { result, calls } = run([page(range(60,30),1), page(range(30,30),2)], limit);
    assert.deepEqual((await result).map(t => t.id), range(60,limit));
    assert.deepEqual(calls, limit > 30 ? [0,1] : [0]);
  });
}
