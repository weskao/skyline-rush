// Verify the browser's real displayed size, all redesigned image decodes and prototype interaction.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const origin=process.env.GARAGE_STUDIO_ORIGIN||'http://127.0.0.1:5198';
const manifest=JSON.parse(await readFile(new URL('delivery-manifest.json',import.meta.url),'utf8'));
const repoDoc=origin+'/docs/designs/motorsport-ui-overhaul/';
const studio=repoDoc+'garage-studio-preview/index.html';
const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_BIN||undefined,args:['--enable-unsafe-swiftshader','--no-sandbox']});
let checks=0;
try{
 for(const [width,height] of [[320,568],[390,844],[844,390],[820,1180],[1440,900]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  await p.goto(repoDoc+'visual-overhaul-preview.html',{waitUntil:'domcontentloaded'});
  const stats=await p.locator('#garage-studio-refresh').evaluate(async section=>{
   for(const details of section.querySelectorAll('details'))details.open=true;
   const results=await Promise.all([...section.querySelectorAll('img')].map(async img=>{
    img.loading='eager';
    try{await img.decode()}catch{return {error:img.getAttribute('src')}}
    const r=img.getBoundingClientRect(), fig=img.closest('figure').getBoundingClientRect();
    return {path:img.getAttribute('src'),ratio:img.naturalWidth/r.width,v:img.naturalHeight/r.height,
      natural:[img.naturalWidth,img.naturalHeight],width:r.width,
      clips:r.left<fig.left-.5||r.right>fig.right+.5||r.left<0||r.right>innerWidth+.5};
   }));
   return results;
  });
  assert.equal(stats.length,manifest.entries.length,{width,height});
  assert.equal(new Set(stats.map(s=>s.path)).size,manifest.distinctWebP);
  for(const row of stats){
   assert.ok(!row.error,JSON.stringify(row));
   assert.ok(!row.clips&&row.width>0,JSON.stringify(row));
   assert.ok(row.ratio>=2.999&&row.v>=2.999,JSON.stringify(row));
   checks++;
  }
  console.log(width+'×'+height+': '+stats.length+' verified');
  await p.close();
 }
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 await p.goto(studio+'?tab=store&device=mobile-portrait');
 await p.getByRole('button',{name:'查看詳情',exact:true}).click();
 assert.ok(await p.getByRole('dialog',{name:'商品詳情',exact:true}).isVisible());
 await p.keyboard.press('Escape');
 assert.equal(await p.getByRole('dialog',{name:'商品詳情',exact:true}).isVisible(),false);
 assert.equal(await p.getByRole('button',{name:'查看詳情',exact:true}).evaluate(e=>e===document.activeElement),true);
 await p.getByRole('navigation',{name:'車庫分頁'}).getByRole('button',{name:'車漆',exact:true}).click();
 assert.ok(await p.getByRole('heading',{name:'車漆工作台'}).isVisible());
 console.log(checks+' image display/decode checks and mobile detail focus/navigation passed.');
}finally{await b.close()}
