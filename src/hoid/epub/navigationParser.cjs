'use strict';
const { resolveHref } = require('./packageReader.cjs');
function children(n){return Array.isArray(n&&n.children)?n.children:[];}
function local(n){return String(n&&(n.localName||n.name)||'').split(':').pop().toLowerCase();}
function attrs(n){return n&&n.attributes||{};}
function text(n){if(!n)return '';if(typeof n.text==='string')return n.text.trim();if(typeof n.textContent==='string')return n.textContent.trim();return children(n).map(text).filter(Boolean).join(' ').trim();}
function descendants(n,tag){const out=[];const walk=x=>{for(const c of children(x)){if(local(c)===tag)out.push(c);walk(c);}};walk(n);return out;}
function hrefTarget(base,href,manifest,spine){
 if(typeof href!=='string'||!href.trim())throw Error('NAV_HREF_MISSING');
 const [raw,fragment='']=href.split('#',2);
 const path=resolveHref(base,raw);
 const item=manifest.find(x=>x.path===path);if(!item)throw Error('NAV_TARGET_NOT_IN_MANIFEST');
 const entry=spine.find(x=>x.path===path);if(!entry)throw Error('NAV_TARGET_NOT_IN_SPINE');
 return {path,fragment:fragment?decodeURIComponent(fragment):null,spineIndex:entry.index,linear:entry.linear};
}
function parseEpub3(root,base,manifest,spine){
 const navs=descendants(root,'nav');
 const toc=navs.find(n=>String(attrs(n)['epub:type']||attrs(n).type||'').split(/\s+/).includes('toc')||attrs(n).role==='doc-toc');
 if(!toc)throw Error('TOC_NAV_NOT_FOUND');
 const list=descendants(toc,'ol')[0];if(!list)throw Error('TOC_LIST_NOT_FOUND');
 function parseList(ol){
  return children(ol).filter(x=>local(x)==='li').map(li=>{
   const a=children(li).find(x=>local(x)==='a'||local(x)==='span');
   const nested=children(li).find(x=>local(x)==='ol');
   if(!a&&!nested)throw Error('EMPTY_TOC_ENTRY');
   const label=a?text(a):'';
   const target=a&&attrs(a).href?hrefTarget(base,attrs(a).href,manifest,spine):null;
   if(!label&&!target)throw Error('INVALID_TOC_ENTRY');
   return Object.freeze({label:label||null,target,children:Object.freeze(nested?parseList(nested):[])});
  });
 }
 return parseList(list);
}
function parseNcx(root,base,manifest,spine){
 const map=descendants(root,'navmap')[0];if(!map)throw Error('NCX_NAVMAP_NOT_FOUND');
 function parsePoints(parent){
  return children(parent).filter(x=>local(x)==='navpoint').map(point=>{
   const labelNode=descendants(point,'navlabel')[0],content=children(point).find(x=>local(x)==='content');
   if(!content||!attrs(content).src)throw Error('NCX_CONTENT_MISSING');
   const target=hrefTarget(base,attrs(content).src,manifest,spine),label=labelNode?text(labelNode):'';
   const nested=children(point).find(x=>local(x)==='navpoint');
   const allNested=children(point).filter(x=>local(x)==='navpoint');
   return Object.freeze({label:label||null,target,children:Object.freeze(allNested.flatMap(x=>parsePoints({children:[x]})))});
  });
 }
 return parsePoints(map);
}
function parseNavigation({format,document,navPath,manifest,spine}){
 if(!document||!Array.isArray(manifest)||!Array.isArray(spine)||typeof navPath!=='string')throw TypeError('Invalid navigation input');
 const base=navPath.split('/').slice(0,-1).join('/');
 let entries;
 if(format==='epub3')entries=parseEpub3(document,base,manifest,spine);
 else if(format==='ncx')entries=parseNcx(document,base,manifest,spine);
 else throw Error('UNSUPPORTED_NAV_FORMAT');
 if(!entries.length)throw Error('EMPTY_NAVIGATION');
 return Object.freeze({format,navPath,entries:Object.freeze(entries),entryCount:count(entries)});
}
function count(nodes){return nodes.reduce((n,x)=>n+1+count(x.children),0);}
module.exports={parseNavigation};
