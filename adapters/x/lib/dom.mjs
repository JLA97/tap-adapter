export const headers = { 'User-Agent': '${{ browser.userAgent.replace("HeadlessChrome/", "Chrome/") }}' };
// Browser-side helpers shared by the timeline and detail views.
export const dom = String.raw`
const sleep = ms => new Promise(r => setTimeout(r,ms));
const all = (root,sel) => [...root.querySelectorAll(sel)];
const clean = s => (s||'').replace(/\u00a0/g,' ').trim();
const txt = e => clean(e?.innerText);
const pathOf = a => a?.pathname ?? a?.getAttribute("href") ?? "";
const post = a => a?.hostname && !/^(www\.)?(x|twitter)\.com$/.test(a.hostname) ? null : pathOf(a).match(/^\/(\w+)\/(?:status|article)\/(\d+)(?:\/history)?\/?$/);
const canonicalUrl = (handle,id,fallback) => handle && id ? 'https://x.com/'+handle+'/status/'+id : fallback;
const group = '[role="group"][aria-label]';
const rich = '[data-article-part="body"],[data-testid="longformRichTextComponent"],[data-testid="twitterArticleRichTextView"]';
const frame = '[data-slot="embedded-tweet-frame"],div[role="link"]:not([data-article-part])';
const boundary = '[data-testid="placementTracking"],[data-testid="promotedIndicator"]';
const cards = (scope=document.querySelector('main,[role=main]')||document) => all(scope,'article').filter(e=>!e.parentElement.closest('article'));
const own = (e,sel) => all(e,sel).filter(n=>n.closest('article')===e && !n.closest(frame));
const stamp = (e,id) => own(e,'a[href*="/status/"]').find(a=>post(a) && (!id || post(a)[2]===id) && (a.querySelector('time')||/^\d|^刚刚|^最后编辑于|^上次编辑|^Last edited|^now|^[A-Z][a-z]{2} \d/i.test(txt(a))) && !a.closest(rich));
const failIfBlocked = () => {
  if(location.protocol==='chrome-error:' || !/^(www\.)?(x|twitter)\.com$/.test(location.hostname))
    throw Error('X navigation failed: '+(document.body?.innerText.match(/HTTP ERROR \d+|ERR_[A-Z_]+/)?.[0]||'unexpected site'));
  if(/\/(login|i\/flow\/login|account\/access)/.test(location.pathname))throw Error('X session unavailable: login or verification required');
};
const parseTime = a => {
  if(pathOf(a).endsWith('/history')||/最后编辑于|上次编辑|Last edited/i.test(txt(a)))return null;
  const iso=a?.querySelector('time')?.getAttribute("datetime");
  if(iso && !isNaN(Date.parse(iso)))return new Date(iso).toISOString();
  const t=txt(a), cn=t.match(/^(\d{1,2}):(\d{2})\s*·\s*(\d{4})年(\d+)月(\d+)日/);
  if(cn)return new Date(+cn[3],cn[4]-1,+cn[5],+cn[1],+cn[2]).toISOString();
  if(/^\d+:\d{2}\s*(AM|PM)\s*·\s*\w+ \d+, \d{4}/i.test(t)){
    const d=Date.parse(t.split('·')[1].trim()+' '+t.split('·')[0].trim());
    if(!isNaN(d))return new Date(d).toISOString();
  }
  return null;
};
const mini = (root,q=false) => {
  const label=txt(root);
  const fields = q ? all(root,'[data-testid="tweetText"],div[lang],p[lang],div.whitespace-pre-wrap[dir],span[id$="-text"]') : own(root,'[data-testid="tweetText"],div[lang],p[lang],div.whitespace-pre-wrap[dir],span[id$="-text"]');
  const el=fields.find(n=>!n.closest(rich)&&!n.closest('[data-article-part="title"]'));
  const body=q?null:own(root,rich)[0];
  const heading=q?null:own(root,'[data-article-part="title"],[data-testid="twitter-article-title"]')[0];
  const cardTitle = label.match(/(?:^|\n)(?:Article|文章)\n([^\n]+)/)?.[1];
  const title=txt(heading)||cardTitle||null;
  const text=txt(body)||txt(el).replace(/\s*(?:Show more|显示更多)$/i,'')||null;
  return {title,text,isArticle:!!(body||title),isTruncated:!!(el?.querySelector('button')?.innerText.match(/Show more|显示更多/i)||/^(Show more|显示更多)$/mi.test(label)),language:(body||el)?.lang||null};
};
const parseQuote = e => {
  const q=all(e,frame).find(n=>!n.closest(rich)&& (n.querySelector('article,a[href*="/status/"]')||/\n@\w+\n/.test(txt(n))));
  if(!q)return null;
  const parts=txt(q).split('\n'),idx=parts.findIndex(l=>/^@\w+$/.test(l));
  const a=all(q,'a').find(a=>post(a)),p=post(a);
  const authorHandle=idx>=0?parts[idx].slice(1):p?.[1]||null;
  const {language,...v}=mini(q,true);
  return {...v,tweetId:p?.[2]||null,url:canonicalUrl(authorHandle,p?.[2],null),authorHandle,authorName:parts[idx-1]||null};
};
const links = (e) => {
  const out=new Map();
  for(const a of all(e,'a[href^="http"]')){
    if(a.closest('article')!==(e.matches(rich)?null:e) || a.closest('[data-slot="embedded-tweet-frame"]') || /(^|\.)((x|twitter)\.com|twimg\.com)$/.test(a.hostname))continue;
    if(out.has(a.href))continue;
    const expandedUrl=/^https?:\/\//.test(a.title)&&URL.canParse(a.title)?a.title:a.hostname==='t.co'?null:a.href;
    out.set(a.href,{url:a.href,expandedUrl,domain:expandedUrl?new URL(expandedUrl).hostname:null,displayText:txt(a)||null,title:txt(a.querySelector('[role=heading],h2,h3,[data-testid="card.layoutLarge.detail"]'))||null});
  }
  return [...out.values()];
};
const media = e => all(e,'img[src*="twimg.com/media/"],video,img[src*="video_thumb"]').filter(n=>n.closest('article')===(e.matches(rich)?null:e)&&!n.closest('[data-slot="embedded-tweet-frame"]')).map(n=>{
  const image=n.tagName==='IMG',thumb=image&&n.src.includes('video_thumb');
  return {type:thumb?'video':image?'image':n.loop?'gif':'video',url:!thumb&&/^https?:/.test(n.src)?n.src:null,previewUrl:n.poster||(thumb?n.src:null),altText:n.alt||null,width:n.naturalWidth||n.videoWidth||null,height:n.naturalHeight||n.videoHeight||null};
});
const parse = (e,id) => {
  const a=stamp(e,id), p=post(a);
  if(!p)return null;
  const tweetId=p[2],authorHandle=p[1],authorUrl='https://x.com/'+authorHandle;
  const authorName=own(e,'a').filter(n=>pathOf(n).toLowerCase()==='/'+authorHandle.toLowerCase()).map(txt).find(t=>t && !t.startsWith('@'))||txt(own(e,'[data-testid="User-Name"]')[0]).split('\n')[0]||null;
  const metricsText=own(e,group).map(n=>n.getAttribute("aria-label")).find(l=>/赞|回复|转帖|收藏|观看|likes?|repl(y|ies)|bookmarks?|reposts?|views?/i.test(l))||null;
  const buttonLabels=own(e,'button[aria-label],[role=button][aria-label]').map(n=>n.getAttribute("aria-label")?.trim()).filter(Boolean);
  const count = re => {
    const part=metricsText?.replace(/(\d),(?=\d{3}\b)/g,'$1').split(/[、,，]/).map(v=>v.trim()).find(v=>re.test(v));
    if(part&&/^\d+\s/.test(part))return Number.parseInt(part,10);
    const exact=buttonLabels.map(label=>label.replace(/(\d),(?=\d{3}\b)/g,'$1').split(/[。.,]/)[0]).find(label=>/^\d+\s/.test(label)&&re.test(label));
    return exact?Number.parseInt(exact,10):null;
  };
  const quotedTweet=parseQuote(e);
  const prefix=txt(e).split('\n').slice(0,6).join('\n');
  const v=mini(e), url=canonicalUrl(authorHandle,tweetId,a.href);
  if(quotedTweet&&!e.querySelector(rich)&&!own(e,'[data-testid="twitter-article-title"]')[0]){v.isArticle=false;v.title=null;}
  const ownButtons=own(e,'button,[role="button"]').map(txt);
  v.isTruncated=ownButtons.some(l=>/^(显示更多|Show more)$/i.test(l))||!!own(e,'[data-testid="tweet-text-show-more-link"]').length;
  return {...v,tweetId,url,authorHandle,authorName,authorUrl,quotedTweet,externalLinks:links(e),media:media(e),
    publishedAtText:txt(a)||null,publishedAt:parseTime(a),capturedAt:new Date().toISOString(),
    isTranslated:ownButtons.some(t=>/^(Show original|显示原文)$/i.test(t))||/翻译自 |Translated from /.test(prefix),
    isReply:/^(回复 @|Replying to )/mi.test(prefix),isQuote:!!quotedTweet,
    isAd:!!e.closest(boundary)||!!e.querySelector('[data-testid="promotedIndicator"]')||/^(Ad|广告|Promoted)$/m.test(prefix),
    isRepost:/reposted$|转帖了$|已转帖$/mi.test(prefix),repostedBy:prefix.match(/^@(\w+) (?:reposted|转帖了)/mi)?.[1]||null,
    metricsText,likeCount:count(/次点赞|\blikes?\b/i),replyCount:count(/条回复|\brepl(y|ies)\b/i),bookmarkCount:count(/次收藏|次加入书签|\bbookmarks?\b/i),viewCount:count(/次观看|\bviews?\b/i),repostCount:count(/转帖|\breposts?\b/i),
    articleUrl:v.isArticle?authorUrl+'/article/'+tweetId:null};
};
const expand = e => {
 let clicked=false;
 for(const b of own(e,'button,[role=button],[data-testid="tweet-text-show-more-link"]'))
   if(/^(Show more|显示更多)$/i.test(txt(b)) && !b.closest('a') && (b.closest('div.whitespace-pre-wrap,[data-testid=tweetText]')||b.dataset.testid==='tweet-text-show-more-link')){b.click();clicked=true;}
 return clicked;
};
failIfBlocked();
if(document.hidden)throw Error('X requires an active page. Use TAP 0.1.10 or newer with Chrome focus emulation.');
`;
