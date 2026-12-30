import {common,detail} from './lib/schema.mjs';
import {dom,headers} from './lib/dom.mjs';
import {legacy} from './lib/legacy.mjs';

export default {
  browser: { active: true },
  description:'Read one X post or Article with engagement, optional comments and author continuations. Use --mode dom for rendered pages only.',
  args:[
    {name:'url',default:'https://x.com/trq212/article/2052809885763747935',description:'Public X status or article URL.'},
    {name:'mode',default:'auto',enum:['auto','dom'],description:'auto uses the existing comment API with DOM fallback; dom reads only rendered posts.'},
    {name:'comment-limit',default:10,minimum:0,description:'Maximum replies, 0 skips replies.'},
    {name:'include-thread',default:false,description:'Look for numbered author continuations.'},
    {name:'thread-limit',default:20,minimum:0,description:'Maximum follow-up posts, excluding the main post.'}
  ],
  output:{type:'list',itemName:'article',fields:{...common,...detail}},
  columns:['authorHandle','title','text','comments','url'],
  pipeline:[
    {navigate:{url:'${{ /^https:\\/\\/(?:www\\.)?(?:x|twitter)\\.com\\/\\w+\\/(?:status|article)\\/\\d+(?:[/?#].*)?$/.test(args.url) ? args.url.replace("/article/","/status/") : (()=>{throw Error("Invalid X post URL")})() }}',headers}},
    {evaluate:'(async()=>{const args=${{ JSON.stringify(args) }};'+dom+legacy+String.raw`
const requestedUrl=args.url, [, , kind,id]=new URL(requestedUrl).pathname.split('/');
const limit=args['comment-limit'], threads=args['include-thread']?args['thread-limit']:0;
const findMain=()=>cards().find(c=>stamp(c,id));
const articleBody=()=>all(document,rich).find(el=>!el.closest('article')&&!el.closest(frame));
for(let n=0;n<40;n++){
  failIfBlocked();
  const candidate=findMain();
  if(kind==='article' && articleBody())break;
  if(candidate){
    if(own(candidate,rich).length)break;
    const preview=mini(candidate);
    if(kind!=='article' && !preview.isArticle && (preview.text||media(candidate).length||parseQuote(candidate)))break;
  }
  await sleep(300);
}
let main=findMain();
if(main && expand(main)){await sleep(450); main=findMain()||main;}
const body=main?own(main,rich)[0]:kind==='article'?articleBody():null;
if(kind==='article' && !body)throw Error('X Article: reading view missing; check login or availability.');
if(!main&&!body)throw Error('X: requested post missing; check session or availability.');
let result=main?parse(main,id):null;
if(body){
  const canonical=document.querySelector('link[rel="canonical"]')?.href||location.href;
  const pageId=new URL(canonical,location.href).pathname.match(/\/(?:article|status)\/(\d+)/)?.[1];
  if(pageId!==id)throw Error('X Article: requested article ID mismatch.');
  const container=body.closest('[data-testid=twitterArticleReadView]')||main||document;
  const wrapper=body.closest('[hidden]');
  const hidden=wrapper?.getAttribute('hidden');
  if(wrapper)wrapper.removeAttribute('hidden');
  try {
    const title=txt(container.querySelector('[data-article-part=title],[data-testid=twitter-article-title]'));
    let text=txt(body);
    for(const nested of all(body,'article[data-testid=tweet],[data-testid=simpleTweet]'))text=text.replace(txt(nested),'');
    if(!title||!text.trim())throw Error('X Article still loading or missing title/body');
    if(!result){
      const byline=container.querySelector('[data-article-part=byline]');
      const authorHandle=txt(byline).match(/@(\w{1,15})\b/)?.[1]||
        container.querySelector('[data-testid^="UserAvatar-Container-"]')?.getAttribute('data-testid').slice('UserAvatar-Container-'.length)||
        new URL(requestedUrl).pathname.split('/')[1];
      const authorName=all(byline||container,'a').find(n=>pathOf(n)==='/'+authorHandle&&!body.contains(n)&&txt(n)&&!txt(n).startsWith('@'));
      const authorUrl='https://x.com/'+authorHandle;
      result={tweetId:id,url:canonicalUrl(authorHandle,id),authorHandle,authorName:txt(authorName)||null,authorUrl,
        externalLinks:links(body),media:media(body),capturedAt:new Date().toISOString(),isTruncated:false};
      for(const k of ['language','quotedTweet','repostedBy','publishedAt','publishedAtText','likeCount','replyCount','repostCount',
        'viewCount','bookmarkCount','metricsText','isTranslated','isReply','isRepost','isQuote','isAd'])result[k]=null;
    }
    Object.assign(result,{title,text:text.trim(),isArticle:true,articleUrl:result.authorUrl+'/article/'+id});
  } finally {
    if(wrapper)wrapper.setAttribute('hidden',hidden);
  }
}
if(!result.text&&!result.media.length&&!result.isQuote&&!result.externalLinks.length)throw Error('Post body not loaded');
const time=result.publishedAtText||'';
const isEdited=/Last edited|已编辑|最后编辑于|上次编辑/i.test(time)||/Last edited|上次编辑/.test(txt(main).slice(-220));
const minutes=txt((main||document).querySelector('[data-article-part=byline]')).match(/(\d+)\s*(?:min|分钟)/i);
const readingMinutes=minutes?+minutes[1]:null;
const fields=(p)=>{const {tweetId,url,authorHandle,text,publishedAt,publishedAtText,likeCount,replyCount,repostCount,isTruncated,externalLinks}=p;
 return {tweetId,url,authorHandle,text,publishedAt,publishedAtText,likeCount,replyCount,repostCount,isTruncated,externalLinks};};
const api=limit && args.mode==='auto'?await fetchCommentsFromApi(id):null;
const comments=new Map(),thread=[],seen=new Set([id]);
for(const c of api||[])comments.set(c.tweetId,{...c,isAuthor:c.authorHandle===result.authorHandle});
const prefix=t=>t?.match(/^\s*(?:\(?|#)(\d{1,3})\s*[/／](\d{0,3})(?=\s|[.)]|$)/);
let next=Number(prefix(result.text)?.[1]||0)+1, total=Number(prefix(result.text)?.[2]||0), after=false, idle=0, end=false;
const timeline=main?.closest('[aria-label^="Timeline:"],[aria-label^="时间线"]')||undefined;
const needComments=()=>main && api===null && comments.size<limit&&result.replyCount!==0;
const needThread=()=>main && thread.length<threads&&(!total||next<=total);
const deadline=Date.now()+23000;
for(let pass=0;pass<55 && (needComments()||needThread()) && Date.now()<deadline;pass++){
  const before=seen.size, rows=cards(timeline);
  const start=rows.findIndex(e=>stamp(e,id));
  if(start>=0)after=true;
  if(after){
    const items=rows.slice(start+1);
    const more=all(document,'main h2,main [role=heading],main h3').find(h=>/^(Discover more|More posts|发现更多|更多帖子)$/i.test(txt(h)));
    let expanded=false;
    for(const e of items)if(!seen.has(post(stamp(e))?.[2])&&expand(e))expanded=true;
    if(expanded)await sleep(300);
    for(const e of items){
      if((more && more.compareDocumentPosition(e)&4)||/^(Discover more|More posts|发现更多|更多帖子)$/im.test(txt(e.closest('[data-testid=cellInnerDiv]')?.previousElementSibling))){end=true;break;}
      const p=parse(e);
      if(!p || p.isAd || seen.has(p.tweetId))continue;
      seen.add(p.tweetId);
      const isAuthor=p.authorHandle.toLowerCase()===result.authorHandle.toLowerCase(), mark=prefix(p.text);
      if(needThread() && isAuthor && mark && (+mark[1]===next || (!thread.length&&next===1&&+mark[1]===2))){
        next=+mark[1]+1; total=+mark[2]||total;
        comments.delete(p.tweetId);
        thread.push({...fields(p),media:p.media,position:thread.length+1});
      } else if(needComments() && !comments.has(p.tweetId)){
        comments.set(p.tweetId,{...fields(p),isAuthor,authorName:p.authorName,replyDepth:0,inReplyToTweetId:null,inReplyToAuthorHandle:null});
      }
    }
  }
  idle=before===seen.size?idle+1:0;
  if(end||idle>=6||(!needThread()&&!needComments()))break;
  if(start>=0&&pass===0){rows[start].scrollIntoView?.({block:'end'});window.scrollBy(0,340);}
  else window.scrollBy(0,Math.max(window.innerHeight,920));
  await sleep(500);
}
const list=[...comments.values()].slice(0,limit);
return [{...result,requestedUrl,isEdited,readingMinutes,comments:list,thread,
  commentSource:!limit?null:api!==null?'api':main?'dom':null,
  commentsTruncated:!limit?null:result.replyCount===0?false:result.replyCount>list.length||comments.size>limit?true:null,
  threadTruncated:!threads?null:total?next<=total:thread.length>=threads?true:null}];
})()`}
  ]
};
