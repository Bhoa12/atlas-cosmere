'use strict';
function children(n){return Array.isArray(n&&n.children)?n.children:[];}
function name(n){return String(n&&(n.localName||n.name)||'').split(':').pop().toLowerCase();}
function all(n,k){const a=[];const walk=x=>{for(const c of children(x)){if(name(c)===k)a.push(c);walk(c);}};walk(n);return a;}
function value(n){return String(n&&(n.text??n.textContent)||'').trim();}
function attr(n,k){return String(n&&n.attributes&&n.attributes[k]||'');}
function resolveHref(base,href){
 if(typeof href!=='string'||!href.trim()||href.includes('\\')||href.startsWith('/')||/^[a-z][a-z0-9+.-]*:/i.test(href)||/%2f|%5c/i.test(href))throw Error('UNSAFE_HREF');
 let d=href;for(let i=0;i<3;i++){let x;try{x=decodeURIComponent(d)}catch{throw Error('INVALID_HREF_ENCODING')}if(x===d)break;d=x;}
 if(/%[0-9a-f]{2}/i.test(d))throw Error('OVERENCODED_HREF');
 const p=(base?base.split('/'):[]).filter(Boolean);
 for(const s of d.split(/[?#]/,1)[0].split('/')){if(!s||s==='.')continue;if(s==='..'){if(!p.length)throw Error('PATH_TRAVERSAL');p.pop();}else{if(/[\u0000-\u001f\u007f]/.test(s))throw Error('INVALID_PATH');p.push(s);}}
 return p.join('/');
}
function parsePackage({opfPath,opfXml,xmlParser,readEntry}){
 if(typeof xmlParser!=='function'||typeof readEntry!=='function')throw TypeError('xmlParser and readEntry required');
 if(typeof opfPath!=='string'||!opfPath||typeof opfXml!=='string')throw TypeError('Invalid input');
 const doc=xmlParser(opfXml,{disallowDoctype:true,externalEntities:false});
 const pkg=name(doc)==='package'?doc:all(doc,'package')[0];if(!pkg)throw Error('PACKAGE_ELEMENT_MISSING');
 const md=all(pkg,'metadata')[0],mf=all(pkg,'manifest')[0],sp=all(pkg,'spine')[0];if(!md||!mf||!sp)throw Error('PACKAGE_STRUCTURE_INCOMPLETE');
 const base=opfPath.split('/').slice(0,-1).join('/');
 const items=all(mf,'item').map(n=>{const id=attr(n,'id'),href=attr(n,'href'),mediaType=attr(n,'media-type')||attr(n,'mediaType');if(!id||!href||!mediaType)throw Error('INVALID_MANIFEST_ITEM');return{id,href,path:resolveHref(base,href),mediaType,properties:attr(n,'properties').split(/\s+/).filter(Boolean)};});
 const ids=new Set();for(const x of items){if(ids.has(x.id))throw Error('DUPLICATE_MANIFEST_ID');ids.add(x.id);}
 const byId=new Map(items.map(x=>[x.id,x]));
 const spine=all(sp,'itemref').map((n,index)=>{const idref=attr(n,'idref'),x=byId.get(idref);if(!x)throw Error('UNRESOLVED_SPINE_REFERENCE');return{index,idref,path:x.path,linear:attr(n,'linear')!=='no'};});
 if(!spine.length)throw Error('EMPTY_SPINE');
 const nav=items.find(x=>x.properties.includes('nav'))||null,ncx=byId.get(attr(sp,'toc'))||null;
 return Object.freeze({version:attr(pkg,'version')||'unknown',uniqueIdentifier:attr(pkg,'unique-identifier'),metadata:Object.freeze({titles:Object.freeze(all(md,'title').map(value).filter(Boolean)),languages:Object.freeze(all(md,'language').map(value).filter(Boolean)),identifiers:Object.freeze(all(md,'identifier').map(value).filter(Boolean))}),manifest:Object.freeze(items.map(x=>Object.freeze({...x,properties:Object.freeze(x.properties)}))),spine:Object.freeze(spine.map(Object.freeze)),navigation:Object.freeze({epub3:nav&&nav.path||null,ncx:ncx&&ncx.path||null})});
}
module.exports={parsePackage,resolveHref};
