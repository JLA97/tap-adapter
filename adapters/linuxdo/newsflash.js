// TAP scopes navigate.headers to the initial document, including JSON documents.
// Navigate each page directly so that the same headers apply to every list request.
const headers = {
  'Accept-Language': 'zh-CN,zh;q=0.9',
  'User-Agent': '${{ browser.userAgent.replace("HeadlessChrome/", "Chrome/") }}',
};

const readPage = `(() => {
  const url = new URL(location.href);
  const page = Number(url.searchParams.get('page') || 0);
  const pre = document.querySelector('pre');
  if (url.origin !== 'https://linux.do' || url.pathname !== '/c/news/34.json' ||
      url.searchParams.get('order') !== 'created' || !pre || document.contentType !== 'application/json') {
    throw new Error('未收到前沿快讯 JSON，请检查 TAP 浏览器登录和验证状态。');
  }
  const list = JSON.parse(pre.textContent).topic_list;
  if (!Array.isArray(list?.topics)) throw new Error('未收到分类列表，页码 ' + page);
  for (const t of list.topics) {
    if (![t.id, t.posts_count, t.views, t.like_count, t.category_id].every(Number.isSafeInteger) ||
        t.posts_count < 1 || !t.title || !Number.isFinite(Date.parse(t.created_at)) ||
        !Array.isArray(t.tags) || t.tags.some(tag => typeof tag.name !== 'string')) {
      throw new Error('前沿快讯主题字段异常，页码 ' + page);
    }
  }
  if (list.more_topics_url) {
    const next = new URL(list.more_topics_url, url.origin);
    if (next.origin !== url.origin || next.pathname !== '/c/news/34' ||
        next.searchParams.get('order') !== 'created' || next.searchParams.get('page') !== String(page + 1)) {
      throw new Error('前沿快讯分页地址异常，已停止。');
    }
    if (!list.topics.length) throw new Error('分页未返回新主题，页码 ' + page);
  }
  return { page, topics: list.topics, more: Boolean(list.more_topics_url) };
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
    { navigate: {
      url: 'https://linux.do/c/news/34.json?order=created${{ args.page ? "&page=" + args.page : "" }}',
      headers,
    } },
    { evaluate: { code: readPage, as: 'first' } },
    { evaluate: `(() => {
      const size = \${{ data.topics.length }};
      const page = \${{ data.page }};
      if (page !== \${{ args.page }}) throw new Error('前沿快讯起始页与请求不符。');
      if (!\${{ data.more }} || size >= \${{ args.limit }}) return [];
      return Array.from({ length: Math.ceil(\${{ args.limit }} / size) - 1 }, (_, i) => page + i + 1);
    })()` },
    { foreach: {
      concurrency: 1,
      steps: [
        { evaluate: `(async () => {
          const previous = ${readPage};
          if (!previous.more) return [];
          if (previous.page + 1 !== \${{ item }}) throw new Error('前沿快讯分页不连续。');
          await new Promise(resolve => setTimeout(resolve, 15000));
          return [previous.page + 1];
        })()` },
        { foreach: {
          concurrency: 1,
          steps: [
            { navigate: { url: 'https://linux.do/c/news/34.json?order=created&page=${{ item }}', headers } },
            { evaluate: readPage },
          ],
        } },
      ],
    } },
    { evaluate: `(() => {
      const pages = JSON.parse(\${{ JSON.stringify(JSON.stringify([state.first, ...data.flat()])) }});
      const rows = new Map();
      let expected = \${{ args.page }};
      for (const {page, topics} of pages) {
        if (page !== expected++) throw new Error('前沿快讯页码与请求不符。');
        const before = rows.size;
        for (const topic of topics) if (!rows.has(topic.id)) rows.set(topic.id, topic);
        if (topics.length && before === rows.size) throw new Error('分页未返回新主题，页码 ' + page);
      }
      if (rows.size < \${{ args.limit }} && pages.at(-1).more) {
        throw new Error('前沿快讯分页数据发生变化，去重后数量不足，请重试。');
      }
      return Array.from(rows.values()).sort((a,b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    })()` },
    { map: {
      id: '${{ item.id }}',
      title: '${{ item.title }}',
      url: 'https://linux.do/t/topic/${{ item.id }}',
      createdAt: '${{ item.created_at }}',
      viewCount: '${{ item.views }}',
      postCount: '${{ item.posts_count }}',
      replyCount: '${{ item.posts_count - 1 }}',
      likeCount: '${{ item.like_count }}',
      tags: '${{ JSON.stringify(item.tags.map(tag => tag.name)) }}',
      categoryId: '${{ item.category_id }}',
    } },
    // TAP 0.1.9 renders map templates as strings. Restore the JSON schema types.
    { evaluate: `JSON.parse(\${{ JSON.stringify(JSON.stringify(data)) }}).map(row => ({
      ...row, id: Number(row.id), categoryId: Number(row.categoryId), viewCount: Number(row.viewCount),
      postCount: Number(row.postCount), replyCount: Number(row.replyCount), likeCount: Number(row.likeCount),
      tags: JSON.parse(row.tags),
    }))` },
    { limit: '${{ args.limit }}' },
  ],
};
