import {common,feed} from './lib/schema.mjs';
import {dom,headers} from './lib/dom.mjs';
export default {
  browser: { active: true },
  description:'Collect rendered X home timeline posts in first-seen order from a signed-in browser, excluding ads by default.',
  args:[
    {name:'tab',default:'for-you',enum:['for-you','following'],description:'Timeline to select and verify.'},
    {name:'limit',default:50,minimum:1,description:'Maximum unique posts.'},
    {name:'max-scrolls',default:100,minimum:0,description:'Stop after this many scrolls.'},
    {name:'scroll-delay',default:800,minimum:100,description:'Delay after scroll in milliseconds.'},
    {name:'include-reposts',default:true,description:'Keep reposts; deduplicate original IDs.'},
    {name:'include-replies',default:true,description:'Keep visible replies.'},
    {name:'include-ads',default:false,description:'Keep ads with a visible post ID.'}
  ],
  output:{type:'list',itemName:'tweet',fields:{...common,...feed}},
  columns:['rank','authorHandle','publishedAtText','text','likeCount','replyCount','url'],
  pipeline:[
    {navigate:{url:'https://x.com/home',headers}},
    {evaluate:'(async()=>{const args=${{ JSON.stringify(args) }};'+dom+String.raw`
      const tab=args.tab, label=tab==='for-you'?/^(为你推荐|For you)$/i:/^(正在关注|关注|已关注|Following)$/i;
      const target=()=>all(document,'[role=tab]').find(n=>n.dataset.pinnedTimeline===tab||label.test(txt(n)));
      for(let i=0;i<40&&!target();i++)await sleep(300);
      if(!target())throw Error('X timeline not available; check access and login');
      if(target().ariaSelected!=='true'){target().click();await sleep(1400);}
      scrollTo(0,0);
      for(let i=0;i<40&&(!cards().some(e=>stamp(e))||target()?.ariaSelected!=='true');i++)await sleep(300);
      const found=new Map();
      let idle=0;
      for(let step=0;step<=args['max-scrolls'];step++){
        failIfBlocked();
        if(target()?.ariaSelected!=='true')throw Error('Cannot verify selected X timeline '+tab);
        const before=found.size;
        for(const card of cards()){
          const v=parse(card);
          if(!v || found.has(v.tweetId)||(!args['include-ads']&&v.isAd)||(!args['include-reposts']&&v.isRepost)||(!args['include-replies']&&v.isReply))continue;
          found.set(v.tweetId,{...v,rank:found.size+1,tab});
          if(found.size>=args.limit)break;
        }
        idle=found.size===before && scrollY+innerHeight>=document.documentElement.scrollHeight-5?idle+1:0;
        if(found.size>=args.limit||idle>=7||step===args['max-scrolls'])break;
        scrollBy(0,Math.max(1150,Math.min(innerHeight*1.2,1450)));
        await sleep(args['scroll-delay']+(idle>1?850:0));
      }
      if(!found.size && !cards().some(e=>stamp(e)))throw Error('No X timeline post IDs found; check page structure/login');
      return [...found.values()];
    })()`},
    {limit:'${{ args.limit }}'}
  ]
};
