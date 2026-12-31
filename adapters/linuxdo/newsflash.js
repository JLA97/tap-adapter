// Keep the browser's own identity. The first response is a document; subsequent
// requests need the response status and cursor, which browserFetch discards.
const endpoint = 'https://linux.do/c/news/34.json?order=created';
const openList = { navigate: {
  url: endpoint + '${{ args.page ? "&page=" + args.page : "" }}',
  headers: { 'Accept-Language': 'zh-CN,zh;q=0.9' },
} };

// Some gateway pages reload themselves. Leave that document before waiting,
// otherwise Chrome can destroy the pending evaluation and its diagnostics.
const responseChecks = `
  const isChallenge = (title, body) => /Just a moment|Attention Required|安全验证/i.test(title) ||
    /challenge-form|Verify you are human|请验证您是真人/i.test(body);
  const temporary = (status, title, body) => [502, 503, 504].includes(status) ||
    (!status && /Bad Gateway|Service Unavailable|Gateway Timeout/i.test(title + ' ' + body));
  const navigationStatus = () => performance.getEntriesByType('navigation')[0]?.responseStatus || 0;
`;
const shouldRetry = { evaluate: `(() => {
  ${responseChecks}
  const status = navigationStatus();
  const body = document.body?.innerText || '';
  const url = new URL(location.href);
  return url.origin + url.pathname === 'https://linux.do/c/news/34.json' &&
    (status || document.contentType === 'text/html') && temporary(status, document.title, body) &&
    !isChallenge(document.title, body) ? [true] : [];
})()` };
const blank = { navigate: 'about:blank' };
const retryOnce = { foreach: { concurrency: 1, steps: [
  blank, { evaluate: 'new Promise(resolve => setTimeout(resolve, 15000))' }, openList,
] } };
const retryTwice = { foreach: { concurrency: 1, steps: [
  blank, { evaluate: 'new Promise(resolve => setTimeout(resolve, 30000))' }, openList,
] } };

const readTopics = `(async () => {
  ${responseChecks}
  const first = \${{ args.page }};
  const limit = \${{ args.limit }};
  const rows = new Map();
  let page = first, stalled = 0;
  while (rows.size < limit) {
    const expected = new URL('${endpoint}');
    if (page) expected.searchParams.set('page', page);
    if (page !== first) await new Promise(resolve => setTimeout(resolve, 15000));

    let list, detail;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 15000 * attempt));
      const initial = page === first && attempt === 0;
      let status, type, title, body, challenge = false, actual;
      if (initial) {
        actual = new URL(location.href);
        status = navigationStatus();
        type = document.contentType;
        title = document.title;
        body = document.querySelector('pre')?.textContent ?? document.body?.innerText ?? '';
      } else {
        try {
          const res = await fetch(expected.href, {
            credentials: 'same-origin', mode: 'same-origin', cache: 'no-store',
            headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000),
          });
          actual = new URL(res.url);
          status = res.status;
          type = res.headers.get('content-type')?.split(';')[0].trim() || '';
          challenge = res.headers.get('cf-mitigated') === 'challenge';
          body = await res.text();
          title = type === 'text/html' ? body.match(/<title[^>]*>([^<]*)<\\/title>/i)?.[1] : '';
        } catch (error) {
          if (attempt < 2) continue;
          throw new Error('前沿快讯 page=' + page + ' 网络读取失败 (' + error.name +
            ')，已取 ' + rows.size + ' 条。' + (detail ? ' 上次响应 ' + detail : ''));
        }
      }
      title = (title || '').replace(/\\s+/g, ' ').trim().slice(0, 100);
      detail = 'page=' + page + ' HTTP ' + (status || '未知') + ' ' + type +
        ' 标题=' + (title || '无') + ' 已取 ' + rows.size + ' 条';
      const html = type === 'text/html';
      if (challenge || (html && isChallenge(title, body))) {
        throw new Error(detail + '，请在 TAP 有头浏览器中完成人机验证。');
      }
      if (status === 401 || actual.pathname.startsWith('/login')) {
        throw new Error(detail + '，请在 TAP 有头浏览器中登录。');
      }
      if (status === 403) throw new Error(detail + '，访问被拒绝。');
      if (status === 429) throw new Error(detail + '，请求受限，请稍后重试。');
      if (actual.origin !== expected.origin || actual.pathname !== expected.pathname ||
          actual.searchParams.get('order') !== 'created' ||
          (actual.searchParams.get('page') ?? '0') !== String(page)) {
        throw new Error(detail + '，分类地址或页码不符。');
      }
      if (temporary(status, title, html ? body : '')) {
        if (!initial && attempt < 2) continue;
        throw new Error(detail + '，网关或上游服务异常，已退避重试 2 次。');
      }
      if ((status && status !== 200) || type !== 'application/json') {
        throw new Error(detail + '，未收到可用的分类 JSON。');
      }
      try { list = JSON.parse(body)?.topic_list; }
      catch { throw new Error(detail + '，分类 JSON 解析失败。'); }
      if (!Array.isArray(list?.topics)) throw new Error(detail + '，缺少 topic_list.topics。');
      break;
    }

    const before = rows.size;
    for (const t of list.topics) {
      if (!t || ![t.id, t.posts_count, t.views, t.like_count, t.category_id].every(Number.isSafeInteger) ||
          t.posts_count < 1 || typeof t.title !== 'string' || !t.title || !Number.isFinite(Date.parse(t.created_at)) ||
          !Array.isArray(t.tags) || t.tags.some(tag => typeof tag?.name !== 'string')) {
        throw new Error(detail + '，主题字段异常。');
      }
      if (!rows.has(t.id)) rows.set(t.id, {
        id: t.id, title: t.title, url: 'https://linux.do/t/topic/' + t.id,
        createdAt: t.created_at, viewCount: t.views, postCount: t.posts_count,
        replyCount: t.posts_count - 1, likeCount: t.like_count,
        tags: t.tags.map(tag => tag.name), categoryId: t.category_id,
      });
    }
    if (!list.more_topics_url) break;
    let next;
    try { next = new URL(list.more_topics_url, expected.origin); }
    catch { throw new Error(detail + '，分页链接无效。'); }
    if (next.origin !== expected.origin || next.pathname !== '/c/news/34' ||
        next.searchParams.get('order') !== 'created' || next.searchParams.get('page') !== String(page + 1)) {
      throw new Error(detail + '，分页地址或页码异常。');
    }
    stalled = rows.size === before ? stalled + 1 : 0;
    if (!list.topics.length || stalled > 1) throw new Error(detail + '，分页没有返回新主题。');
    page++;
  }
  return [...rows.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
})()`;

export default {
  description: '获取 linux.do 前沿快讯板块按创建时间倒序排列的主题列表及互动数据。',
  args: [
    { name: 'limit', type: 'integer', default: 30, minimum: 1, description: '最多返回的主题数，超过一页时按下一页链接串行读取。' },
    { name: 'page', type: 'integer', default: 0, minimum: 0, description: '起始页，0 表示第一页。' },
  ],
  examples: [
    { description: '最新一页', args: {} },
    { description: '跨页读取', args: { limit: 40 } },
    { description: '从第二页开始读取', args: { page: 1, limit: 3 } },
  ],
  output: {
    type: 'list', itemName: 'topic',
    fields: {
      id: { type: 'integer', description: 'linux.do 主题 ID。', format: 'id' },
      title: { type: 'string', description: '主题原始标题。' },
      url: { type: 'string', description: '主题永久链接。', format: 'url' },
      createdAt: { type: 'string', description: '主题创建时间（UTC），不受回复影响。', format: 'iso8601' },
      viewCount: { type: 'integer', description: '主题浏览次数。', unit: 'views' },
      postCount: { type: 'integer', description: '含首帖的帖子总数。', unit: 'posts' },
      replyCount: { type: 'integer', description: '按列表口径计算的回复数，帖子总数减一。', unit: 'replies' },
      likeCount: { type: 'integer', description: '主题获赞数。', unit: 'likes' },
      tags: { type: 'array', description: '标签名称，无标签时为空数组。', items: { type: 'string' } },
      categoryId: { type: 'integer', description: '主题所属分类 ID。', format: 'id' },
    },
  },
  columns: ['id', 'title', 'createdAt', 'viewCount', 'replyCount', 'likeCount', 'tags', 'url'],
  pipeline: [
    openList, shouldRetry, retryOnce, shouldRetry, retryTwice,
    { evaluate: readTopics },
    { limit: '${{ args.limit }}' },
  ],
};
