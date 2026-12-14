'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {parseNavigation}=require('./navigationParser.cjs');
const manifest=[{id:'c1',path:'OPS/ch1.xhtml'},{id:'c2',path:'OPS/ch2.xhtml'}];
const spine=[{index:0,path:'OPS/ch1.xhtml',linear:true},{index:1,path:'OPS/ch2.xhtml',linear:false}];
test('EPUB3 builds hierarchy and resolves spine positions',()=>{
 const doc={name:'html',children:[{name:'nav',attributes:{'epub:type':'toc'},children:[{name:'ol',children:[{name:'li',children:[{name:'a',attributes:{href:'ch1.xhtml'},text:'Chapter 1'},{name:'ol',children:[{name:'li',children:[{name:'a',attributes:{href:'ch2.xhtml#part'},text:'Interlude'}]}]}]}]}]}]};
 const r=parseNavigation({format:'epub3',document:doc,navPath:'OPS/nav.xhtml',manifest,spine});
 assert.equal(r.entryCount,2);assert.equal(r.entries[0].target.spineIndex,0);assert.equal(r.entries[0].children[0].target.linear,false);assert.equal(r.entries[0].children[0].target.fragment,'part');
});
test('NCX resolves navPoints',()=>{
 const doc={name:'ncx',children:[{name:'navMap',children:[{name:'navPoint',children:[{name:'navLabel',text:'One'},{name:'content',attributes:{src:'ch1.xhtml'}}]}]}]};
 const r=parseNavigation({format:'ncx',document:doc,navPath:'OPS/toc.ncx',manifest,spine});assert.equal(r.entries[0].label,'One');
});
test('rejects targets outside manifest',()=>{
 const doc={name:'html',children:[{name:'nav',attributes:{role:'doc-toc'},children:[{name:'ol',children:[{name:'li',children:[{name:'a',attributes:{href:'missing.xhtml'},text:'Bad'}]}]}]}]};
 assert.throws(()=>parseNavigation({format:'epub3',document:doc,navPath:'OPS/nav.xhtml',manifest,spine}),/NAV_TARGET_NOT_IN_MANIFEST/);
});
test('rejects path traversal',()=>{
 const doc={name:'html',children:[{name:'nav',attributes:{role:'doc-toc'},children:[{name:'ol',children:[{name:'li',children:[{name:'a',attributes:{href:'%252e%252e/secret.xhtml'},text:'Bad'}]}]}]}]};
 assert.throws(()=>parseNavigation({format:'epub3',document:doc,navPath:'OPS/nav.xhtml',manifest,spine}));
});
test('rejects unsupported format and empty navigation',()=>{
 assert.throws(()=>parseNavigation({format:'xhtml',document:{},navPath:'OPS/nav.xhtml',manifest,spine}),/UNSUPPORTED_NAV_FORMAT/);
 const doc={name:'html',children:[{name:'nav',attributes:{role:'doc-toc'},children:[{name:'ol',children:[]}]}]};
 assert.throws(()=>parseNavigation({format:'epub3',document:doc,navPath:'OPS/nav.xhtml',manifest,spine}),/EMPTY_NAVIGATION/);
});
