'use strict';
// Exact-source browser regression. Synthetic records, no live accounts or media.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require(process.env.MOVIE_NIGHT_PLAYWRIGHT||'/media/chrishallberg/Storage 22/999_Work/003_Projects/017_xi-io_inbox/node_modules/playwright');
const root=path.resolve(__dirname,'..'),run=path.resolve(process.argv[2]),out=path.join(run,'browser');fs.mkdirSync(out,{recursive:true});
const report={source:'816b15233c90f7a846e919fb94e8c0316a14eec5 plus reviewed candidate',method:'Real Chromium layout and input on production class; synthetic data and isolated storage',cases:[],not_tested:['installed Tauri','physical touch','assistive-technology speech','browser chrome zoom','Loki deployment','chroma/contrast','independent reviewer admission']};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
// Reconstruct exact historical control and submitted patch, never edit the candidate.
const {execFileSync}=require('node:child_process');
assert.notEqual(run,root,'Evidence directory must not be the repository root');
for(const variant of ['base','submitted']) for(const rel of ['web/filter-cubes.css','web/filter-cubes.mjs']) {
 const destination=path.join(run,variant,rel);fs.mkdirSync(path.dirname(destination),{recursive:true});
 fs.writeFileSync(destination,execFileSync('git',['show','816b15233c90f7a846e919fb94e8c0316a14eec5:'+rel],{cwd:root}));
}
const submittedPatch=path.join(root,'verification/fixtures/carousel-container-submitted.patch');
assert.equal(hash(submittedPatch),'c8fa4dd796049e65141e54aeec98d41acbcbe38fd76c0a8b0a874a1733d0327d');
execFileSync('git',['apply','--check',submittedPatch],{cwd:path.join(run,'submitted')});
execFileSync('git',['apply',submittedPatch],{cwd:path.join(run,'submitted')});
report.files=Object.fromEntries(['web/filter-cubes.css','web/filter-cubes.mjs', 'verification/verify-container-peer-review.cjs'].map(p=>[p,hash(path.join(root,p))]));
const fixture=`<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0}#host{display:grid;grid-template-columns:minmax(0,1fr);width:1900px;max-width:100%;container:outer-pane/inline-size}#pane{width:1282px;max-width:100%;min-width:0}#scroll{height:480px;overflow:auto}.cube-row{width:100%}.fixture-fields{display:flex;flex-wrap:wrap;gap:8px;min-width:0}.fixture-fields input{max-width:100%}#nested.title-carousel{width:392px;max-width:100%}.poster-wrap span{display:grid;place-items:center;height:100%}.last{min-height:44px} [hidden]{display:none!important}
</style></head><body><div id="host"><main id="pane"><div class="fixture-fields"><input id="draft" aria-label="Unsent fixture draft"><details id="menu"><summary>Fixture menu</summary>Menu contents</details></div><div id="scroll"><section id="outer-row" class="cube-row"><header class="cube-row-heading"><div class="cube-heading-copy"><h2 id="long-heading">Movie collection</h2><p class="cube-row-summary">Synthetic records, no account</p></div><div class="cube-row-controls"><button id="filters">Filters for this collection</button><button id="previous" aria-label="Previous title">←</button><button id="next" aria-label="Next title">→</button></div></header><div id="track"></div><footer class="cube-row-footer"><p class="cube-row-position">Synthetic position</p><button class="last" id="last">Final collection control</button></footer><section class="title-carousel" id="nested"><div id="track-two"></div></section></section><div style="height:900px" aria-hidden="true"></div><button class="last" id="final">Final content row</button></div></main></div></body></html>`;
const entry=`
window.records=Array.from({length:15},(_,i)=>({id:'record-'+i,type:'movie',title:i===3?'Long title '.repeat(20).slice(0,200):'Duplicate title',year:2000+i,poster:''}));
const poster=r=>{const p=document.createElement('span');p.className='poster-wrap';const t=document.createElement('span');t.textContent='Synthetic artwork';p.append(t);return p};
window.calls={selection:0,action:0};window.carousel=new CenteredCarousel(document.querySelector('#track'),{poster,onSelect:()=>calls.selection++,onOpen:()=>calls.action++});window.second=new CenteredCarousel(document.querySelector('#track-two'),{poster});carousel.setItems(records);carousel.select(3);second.setItems(records);second.select(6);
document.querySelector('#previous').onclick=()=>carousel.move(-1);document.querySelector('#next').onclick=()=>carousel.move(1);window.ready=true;
`;
async function test(name,fn){const c={name,status:'RUNNING'};report.cases.push(c);try{c.observed=await fn();c.status='PASS';}catch(e){c.status='FAIL';c.error=e.stack;}console.log(name,c.status);}
async function mount(browser,variant='candidate'){
 const context=await browser.newContext({viewport:{width:1920,height:1000},reducedMotion:'reduce',serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(8000);
 const network=[],errors=[];await context.route('**/*',r=>{network.push({url:r.request().url(),method:r.request().method()});return r.abort();});page.on('pageerror',e=>errors.push(e.message));
 await page.setContent(fixture);await page.addStyleTag({content:fs.readFileSync(path.join(root,'web/style.css'),'utf8')});
 const sourceRoot=variant==='candidate'?root:path.join(run,variant);
 await page.addStyleTag({content:fs.readFileSync(path.join(sourceRoot,'web/filter-cubes.css'),'utf8')});
 await page.addScriptTag({type:'module',content:fs.readFileSync(path.join(sourceRoot,'web/filter-cubes.mjs'),'utf8')+'\n'+entry});await page.waitForFunction(()=>window.ready);
 return{context,page,network,errors};
}
const metrics=page=>page.evaluate(()=>{const root=document.querySelector('#track'),row=root.closest('.cube-row'),card=root.querySelector('[aria-current=true]'),a=root.getBoundingClientRect(),b=card.getBoundingClientRect(),s=getComputedStyle(row),cap=root.querySelector('.cube-selected-caption');return{viewport:innerWidth,allocated:row.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight),containerName:s.containerName,containerType:s.containerType,cardWidth:parseFloat(getComputedStyle(card).width),centreError:Math.abs(b.left+b.width/2-a.left-a.width/2),pageOverflow:document.documentElement.scrollWidth-innerWidth,selected:root.dataset.selected,caption:cap?.textContent,captionFits:cap?cap.scrollWidth<=cap.clientWidth:false,captionBottom:cap?.getBoundingClientRect().bottom,trackBottom:a.bottom,captionOverlap:cap?b.bottom>cap.getBoundingClientRect().top+parseFloat(getComputedStyle(cap).paddingTop):false};});
(async()=>{const browser=await chromium.launch({executablePath:process.env.MOVIE_NIGHT_CHROME||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});report.browser=browser.version();
try{
await test('unchanged source reproduces wide-viewport narrow-container defect',async()=>{const x=await mount(browser,'base');await x.page.locator('#pane').evaluate(e=>e.style.width='392px');const m=await metrics(x.page);assert.equal(m.cardWidth,190);assert.equal(m.allocated,390);await x.context.close();return{outcome:'DEFECT_REPRODUCED',...m};});
await test('submitted candidate reproduces repeated unassociated live caption',async()=>{const x=await mount(browser,'submitted');const m=await x.page.evaluate(async()=>{
 const next=()=>new Promise(r=>setTimeout(r,0)), c=carousel.caption,card=carousel.root.querySelector('[aria-current=true]');
 // A native same-text assignment may be optimized to zero observer records by the browser.
 // Calibrate using the same real DOM operation, and count redundant attempts through the original setter.
 const native=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
 const control=document.createElement('p');control.textContent='Native control';document.body.append(control);
 let controlMutations=0;const controlObserver=new MutationObserver(v=>controlMutations+=v.length);
 controlObserver.observe(control,{childList:true,subtree:true,characterData:true});
 const controlNode=control.firstChild;control.textContent='Native control';await next();
 const nativeSameMutations=controlMutations,nativeSameChildPreserved=controlNode===control.firstChild;
 controlMutations=0;control.textContent='Native changed';await next();const nativeChangedMutations=controlMutations;
 controlObserver.disconnect();control.remove();
 let writes=0,mutations=0;const observer=new MutationObserver(v=>mutations+=v.length);
 observer.observe(c,{childList:true,subtree:true,characterData:true});
 Object.defineProperty(c,'textContent',{configurable:true,get(){return native.get.call(this)},set(v){writes++;native.set.call(this,v)}});
 const selectedNode=c.firstChild;carousel.render();await next();
 const sameRecordWrites=writes,sameRecordMutations=mutations,sameRecordChildPreserved=selectedNode===c.firstChild;
 const live=c.getAttribute('aria-live'),captionId=c.id,label=card.getAttribute('aria-labelledby');
 writes=0;mutations=0;records[3].title='Changed fixture title';carousel.select(3);await next();
 const changedRecordWrites=writes,changedRecordMutations=mutations,changedTitle=c.textContent;
 delete c.textContent;observer.disconnect();
 return{live,captionId,label,sameRecordWrites,sameRecordMutations,sameRecordChildPreserved,nativeSameMutations,nativeSameChildPreserved,nativeChangedMutations,changedRecordWrites,changedRecordMutations,changedTitle};
 });
 assert.equal(m.live,'polite');assert.equal(m.captionId,'');assert.equal(m.label,null);
 assert.ok([0,1].includes(m.nativeSameMutations));assert.equal(m.nativeChangedMutations,1);
 assert.equal(m.sameRecordWrites,1);assert.equal(m.sameRecordMutations,m.nativeSameMutations);
 assert.equal(m.sameRecordChildPreserved,m.nativeSameChildPreserved);
 if(m.nativeSameMutations>0)assert.ok(m.sameRecordMutations>0); // Original observed mutation requirement when native operation emits a record.
 assert.equal(m.changedRecordWrites,1);assert.equal(m.changedRecordMutations,1);assert.equal(m.changedTitle,'Changed fixture title');
 assert.deepEqual(x.network,[]);assert.deepEqual(x.errors,[]);await x.context.close();
 return{outcome:'DEFECT_REPRODUCED',...m};
});
await test('candidate: exact allocation boundaries and nested independent carousel',async()=>{const x=await mount(browser),values=[];
 for(const width of [320,390,540,541,542,768,850,851,852,1280,1800]){await x.page.locator('#pane').evaluate((e,w)=>e.style.width=(w+2)+'px',width);await x.page.waitForTimeout(20);const m=await metrics(x.page);assert.equal(m.allocated,width);assert.equal(m.cardWidth,width>=851?190:width>=541?165:142);assert.ok(m.centreError<1&&m.pageOverflow<=1);assert.ok(m.captionFits&&!m.captionOverlap);assert.ok(m.captionBottom<=m.trackBottom+1);const inner=await x.page.locator('#track-two [aria-current=true]').evaluate(e=>parseFloat(getComputedStyle(e).width));assert.equal(inner,142);values.push(m);}
 assert.deepEqual(x.network,[]);assert.deepEqual(x.errors,[]);await x.context.close();return values;});
await test('candidate: 59 real shrink/grow reflows preserve nodes, focus, ID and scroll',async()=>{const x=await mount(browser),p=x.page;await p.locator('#draft').fill('Unsent draft stays');await p.locator('#menu').evaluate(e=>e.open=true);
 await p.evaluate(()=>{window.saved={instance:carousel,node:carousel.root.querySelector('[aria-current=true]'),root:carousel.root,secondNode:second.root.querySelector('[aria-current=true]'),id:carousel.root.dataset.selected,input:document.querySelector('#draft'),calls:{...calls}};saved.node.focus();window.pending={id:saved.id,state:'pending'};document.querySelector('#scroll').scrollTop=70;window.beforeScroll=document.querySelector('#scroll').scrollTop;});
 const widths=[...Array.from({length:29},(_,i)=>320+i*37),...Array.from({length:29},(_,i)=>1356-i*37),1280];
 for(const width of widths){await p.locator('#pane').evaluate((e,w)=>e.style.width=(w+2)+'px',width);await p.waitForTimeout(10);assert.ok(await p.evaluate(()=>carousel===saved.instance&&carousel.root===saved.root&&saved.node===document.activeElement&&saved.node===carousel.root.querySelector('[aria-current=true]')&&saved.id===carousel.root.dataset.selected&&saved.secondNode===second.root.querySelector('[aria-current=true]')));}
 const state=await p.evaluate(()=>({draft:document.querySelector('#draft').value,menu:document.querySelector('#menu').open,pending:window.pending,counts:calls,scrollBefore:beforeScroll,scrollAfter:document.querySelector('#scroll').scrollTop}));assert.equal(state.draft,'Unsent draft stays');assert.ok(state.menu);assert.equal(state.pending.state,'pending');assert.deepEqual(state.counts,{selection:1,action:0});assert.equal(state.scrollAfter,state.scrollBefore);
 await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>calls.selection),2);assert.equal(await p.evaluate(()=>calls.action),0);await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>calls.action),1);assert.deepEqual(x.network,[]);await x.context.close();return{resizeSteps:widths.length,...state,selectionThenAction:'one each, no duplicate listener effect'};});
await test('candidate: fallback with zero container rules and normal containment',async()=>{const x=await mount(browser),p=x.page;
 const removal=await p.evaluate(()=>{let removed=0;for(const sheet of document.styleSheets)for(let i=sheet.cssRules.length-1;i>=0;i--){const r=sheet.cssRules[i];if(r instanceof CSSSupportsRule&&r.conditionText.includes('container-type')){sheet.deleteRule(i);removed++;}}let remaining=0;const walk=rules=>{for(const r of rules){if(r instanceof CSSContainerRule)remaining++;if(r.cssRules)walk(r.cssRules)}};for(const s of document.styleSheets)walk(s.cssRules);return{removed,remaining}});assert.equal(removal.remaining,0);assert.equal(removal.removed,1);
 const sizes=[];for(const width of [320,390,768,1280]){await p.locator('#pane').evaluate((e,w)=>e.style.width=(w+2)+'px',width);const m=await metrics(p);assert.equal(m.containerType,'normal');assert.equal(m.cardWidth,142);assert.ok(m.captionFits&&m.pageOverflow<=1);sizes.push(m);}await x.context.close();return{method:'Remove entire enhancement including containment via CSSOM; actual no-query style path, not legacy-engine emulation',...removal,sizes};});
await test('candidate: safe long/RTL/emoji/duplicate captions and accessible association',async()=>{const x=await mount(browser),p=x.page,observed=[];
 for(const title of ['T'.repeat(200),'X'.repeat(256),'שלום עולם • العربية 👩🏽‍🚀 🎬','<img src=x onerror="window.executed=true"> & <script>alert(1)</script>']){await p.evaluate(t=>{records[3].title=t;carousel.select(3)},title);const cap=p.locator('#track .cube-selected-caption'),card=p.locator('#track [aria-current=true]');assert.equal(await cap.textContent(),title);assert.equal(await cap.locator('img,script').count(),0);assert.equal(await cap.getAttribute('dir'),'auto');assert.equal(await cap.getAttribute('aria-live'),null);assert.equal(await card.getAttribute('aria-label'),null);const name=await card.getAttribute('aria-labelledby');assert.ok(name.endsWith(await cap.getAttribute('id')));assert.equal(await p.getByRole('button',{name:'Details: '+title,exact:true}).count(),1);observed.push({title,name,captionFits:(await metrics(p)).captionFits});}
 const stable=await p.evaluate(async()=>{let n=0,writes=0;const cap=carousel.caption,native=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');const o=new MutationObserver(v=>n+=v.length);o.observe(cap,{childList:true,subtree:true,characterData:true});Object.defineProperty(cap,'textContent',{configurable:true,get(){return native.get.call(this)},set(v){writes++;native.set.call(this,v)}});try{carousel.render();await new Promise(r=>setTimeout(r,0));return{mutations:n,writes};}finally{delete cap.textContent;o.disconnect();}});assert.equal(stable.mutations,0);assert.equal(stable.writes,0);assert.equal(await p.evaluate(()=>window.executed===true),false);
 await p.evaluate(()=>{carousel.select(1);window.firstDuplicate=carousel.root.dataset.selected;carousel.select(2)});assert.notEqual(await p.evaluate(()=>firstDuplicate),await p.locator('#track').getAttribute('data-selected'));
 assert.notEqual(await p.locator('#track .cube-selected-caption').getAttribute('id'),await p.locator('#track-two .cube-selected-caption').getAttribute('id'));await p.evaluate(()=>{carousel.release();carousel.setItems(records)});assert.equal(await p.locator('#track .cube-selected-caption').count(),1);await p.evaluate(()=>carousel.setItems([]));assert.ok(await p.locator('#track .cube-selected-caption').isHidden());assert.deepEqual(x.network,[]);await x.context.close();return{titles:observed,sameTitleCaptionMutations:stable.mutations,sameTitleCaptionWrites:stable.writes,duplicateTitlesUseDistinctIDs:true};});
await test('candidate: enlarged text, short scroll regions and reduced-motion effect',async()=>{const x=await mount(browser),p=x.page,states=[];await p.locator('#pane').evaluate(e=>e.style.width='322px');await p.evaluate(()=>document.documentElement.style.fontSize='32px');
 for(const height of [320,480]){await p.locator('#scroll').evaluate((e,h)=>e.style.height=h+'px',height);await p.locator('#final').focus();await p.locator('#final').scrollIntoViewIfNeeded();const value=await p.evaluate(()=>{const a=document.querySelector('#final').getBoundingClientRect(),b=document.querySelector('#scroll').getBoundingClientRect();return{height:b.height,finalTop:a.top,finalBottom:a.bottom,viewportTop:b.top,viewportBottom:b.bottom,focus:document.activeElement.id,captionFont:getComputedStyle(carousel.caption).fontSize}});assert.ok(value.finalTop>=value.viewportTop-1&&value.finalBottom<=value.viewportBottom+1);assert.equal(value.captionFont,'32px');states.push(value);}
 await p.emulateMedia({reducedMotion:'no-preference'});const before=await p.locator('#track .cube-cover').first().evaluate(e=>getComputedStyle(e).transitionDuration);assert.notEqual(before,'0s');await p.emulateMedia({reducedMotion:'reduce'});assert.equal(await p.locator('#track .cube-cover').first().evaluate(e=>getComputedStyle(e).transitionDuration),'0s');await p.screenshot({path:path.join(out,'narrow-short-enlarged.png')});await x.context.close();return{rootTextScale:2,browserChromeZoom:'NOT_TESTED',states,motionBefore:before,motionAfter:'0s'};});
}finally{await browser.close();report.pass=report.cases.every(x=>x.status==='PASS');fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({pass:report.pass,cases:report.cases.map(({name,status,error})=>({name,status,error}))},null,2));if(!report.pass)process.exitCode=1;}})().catch(e=>{console.error(e);process.exitCode=1});
