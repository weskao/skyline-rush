// Local-only design renderer; not imported by the game or its production bundle.
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..');
const preview=dirname(fileURLToPath(import.meta.url));
const source=JSON.parse(await fs.readFile(resolve(preview,'../concept-art/garage-brand-consistent-overhaul/manifest.json'),'utf8'));
const origin=process.env.GARAGE_STUDIO_ORIGIN||'http://127.0.0.1:5198';
const host=origin+'/docs/designs/motorsport-ui-overhaul/garage-studio-preview/index.html';
const capture=(row)=>{
 const id=row.path.split('/garage-brand-consistent-overhaul/').at(-1).replace(/\.webp$/,'');
 const stem=id.split('/').at(-1);
 let viewport=row.representedViewportCssPx|| (row.orientation==='portrait'?[390,844]:[1440,810]);
 let tab=row.tab||'overview', category=row.category||null, state=null;
 const dev=row.device;
 if(category==='wheel-rims'){tab='store';category='rims';}
 const categories={thrusters:'thruster','nitro-trails':'nitro-trail','launch-flares':'launch-flare','drift-trails':'drift-trail'};
 category=categories[category]||category;
 if(id.startsWith('interaction-states/')){
  state=stem;
  if(stem==='foldable-horizontal-hinge'){tab='effects';viewport=[840,630];}
  if(stem.startsWith('wallet-')){
   tab='store';category='all';viewport=({'wallet-mobile-portrait':[390,844],'wallet-mobile-landscape':[844,390],'wallet-tablet':[820,1180],'wallet-foldable':[884,720]})[stem]||[1440,810];
  }
  if(stem.startsWith('wheel-rim-')){tab='store';category='rims';}
  if(stem.startsWith('store-')){tab='store';category=stem==='store-item-equipped'?'rims':'thruster';}
  if(stem.startsWith('collection-')){tab='collection';category=stem==='collection-item-equipped'?'rims':null;}
  if(stem==='paint-material-contact-sheet'||stem==='effects-category-contact-sheet')tab='overview';
 }
 if(id.startsWith('overview/')||id.startsWith('icon-review/')||id.startsWith('vehicle-review/'))state=stem;
 return {id,legacy:row.path,title:row.title,viewport,tab,category,state,device:dev,supplement:row.supplement};
};
const boards=source.entries.map(capture);
for(const [device,viewport] of [['desktop',[1440,810]],['mobile-portrait',[390,844]],['tablet-portrait',[820,1180]]]){
 boards.push({id:device+'/inspection',title:'車輛檢視模式',viewport,tab:'cars',state:'inspection',device,supplement:true});
 if(device==='mobile-portrait')boards.push({id:device+'/item-detail',title:'輪框商品詳情',viewport,tab:'store',category:'rims',state:'mobile-item-detail',device,supplement:true});
}
const core=new Set(['desktop/cars','desktop/paints','desktop/effects','desktop/missions','desktop/store','desktop/collection','mobile-portrait/cars','mobile-portrait/store','tablet-portrait/cars','tablet-portrait/store','tablet-landscape/store','desktop/inspection','mobile-portrait/item-detail','interaction-states/store-purchase-confirmation','shop-categories/wheel-rims']);
const selected=process.env.BOARD_FILTER?boards.filter(b=>new RegExp(process.env.BOARD_FILTER).test(b.id)):process.env.CORE_ONLY?boards.filter(b=>core.has(b.id)):boards;
const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_BIN||undefined,args:['--enable-unsafe-swiftshader','--no-sandbox']});
const all=[];
try{
 for(const row of selected){
  const [width,height]=row.viewport;
  // A screen is drawn directly at this DPR. It is never enlarged from a lower-resolution raster.
  const dpr=width<=460?3:width<=900?2:width>=1600?1:1.3;
  const ctx=await b.newContext({viewport:{width,height},deviceScaleFactor:dpr,reducedMotion:'reduce'});
  try{
   const page=await ctx.newPage(), errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   const q=new URLSearchParams({tab:row.tab,device:row.device,title:row.title});
   if(row.category)q.set('category',row.category);
   if(row.state)q.set('state',row.state);
   await page.goto(host+'?'+q,{waitUntil:'domcontentloaded'});
   await page.locator('[data-ready=true]').waitFor({timeout:20000});
   const status=await page.evaluate(()=>({
    fail:[...document.querySelectorAll('[data-decode-error]')].map(img=>img.getAttribute('src')),
    horizontalOverflow:document.documentElement.scrollWidth>innerWidth+1,
    allTabs:[...document.querySelectorAll('.dock button')].map(x=>{
     const r=x.getBoundingClientRect();return {x:r.left,w:r.width,h:r.height,right:r.right};
    }),
    active:document.querySelectorAll('.dock [aria-pressed=true]').length,
   }));
   if(status.fail.length||errors.length||status.horizontalOverflow||status.allTabs.length!==6 || status.active!==(row.tab==='overview'?0:1)||
    status.allTabs.some(t=>t.w<43.5||t.h<43.5||t.x<0||t.right>width+1)) throw new Error(JSON.stringify({row,status,errors}));
   const png=resolve(preview,'masters',row.id+'.png');
   await fs.mkdir(dirname(png),{recursive:true});
   await page.screenshot({path:png,animations:'disabled',scale:'device'});
   all.push({...row,captureDpr:dpr,png:png.slice(root.length+1),route:'index.html?'+q.toString()});
   console.log(row.id);
  }finally{await ctx.close();}
 }
}finally{await b.close();}
if(!process.env.BOARD_FILTER) await fs.writeFile(resolve(preview,process.env.CORE_ONLY?'core-capture.json':'capture.json'),JSON.stringify(all,null,2)+'\n');
