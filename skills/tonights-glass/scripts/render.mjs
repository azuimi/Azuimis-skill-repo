#!/usr/bin/env node
// Render an issue from its copy and two approved PNGs. Local only.
import {readFileSync,existsSync,writeFileSync,renameSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
import {homedir} from 'node:os';
import {createRequire} from 'node:module';
import {parseArgs} from 'node:util';

function ok(condition,reason){ if(!condition) throw new Error(reason); }
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const lines = s => escape(s).replaceAll('\n','<br>');
const pic = file => 'data:image/png;base64,'+readFileSync(file).toString('base64');
const html = contents => '<!doctype html><html lang="zh-CN"><meta charset="utf-8">'+contents+'</html>';

function prepare(dir, highlight){
  const iso=basename(dir);
  ok(/^\d{4}-\d{2}-\d{2}$/.test(iso) && !isNaN(Date.parse(iso)) && new Date(iso).toISOString().slice(0,10)===iso,'请用有效的 YYYY-MM-DD 目录名');
  const [,m,d]=iso.split('-').map(Number), stamp=m+'.'+d, prefix=m+'月'+d+'日｜今晚这杯，';
  const txt=readFileSync(join(dir,'copy.txt'),'utf8').replace(/\r/g,'').trim();
  const head=txt.match(/^标题\n([^\n]+)\n+摘要\n([^\n]+)\n+正文\n+([^\n]+)\n+([\s\S]+)$/);
  ok(head,'请按文稿格式填写标题、摘要、正文、日期题头和正文段落');
  const [,title,digest,header,copy]=head;
  ok(title.startsWith(prefix)&&title.slice(prefix.length).trim()&&[...title].length<=32,'标题应以「'+prefix+'」开头且不超过 32 字');
  ok(digest.trim()&&[...digest].length<=120,'摘要应为 1 到 120 字');
  ok(header.trim()===stamp+'　今天你喝了吗？','请核对日期题头。目标日期为 '+stamp);
  const parts=copy.split(/\n{2,}/).map(p=>p.trim());
  const note=parts.findIndex(p=>p.startsWith('——'));
  ok(note>=2 && /^今晚这杯　\S/.test(parts[note+1]) && parts.length>=note+7,'请核对诗句、出处、中文酒名、西文名、酒知识、结尾与资料行之间的空行');
  const story=parts.slice(0,note-1), poem=parts[note-1].split('\n'), credit=parts[note];
  const wine=parts[note+1], original=parts[note+2], details=parts.slice(note+3,-3);
  const [bridge,last,sources]=parts.slice(-3);
  ok(/^资料　.+\n未成年人请勿饮酒$/.test(sources),'末段应为「资料　来源简称」换行接「未成年人请勿饮酒」');
  const hi=highlight===undefined?poem.length:Number(highlight);
  ok(Number.isInteger(hi)&&hi>=1&&hi<=poem.length,'高亮行号超出诗句范围');
  return {title,stamp,story,poem,credit,hi,wine,original,details,bridge,last,sources};
}

function compose(a,heading,bottle,alt,dateWidth){
  const para=(value,space=15)=>'<p style="margin:0 0 '+space+'px;font-size:16px;line-height:1.82;letter-spacing:0.5px;text-align:left;">'+value+'</p>';
  const verse=a.poem.map((line,i)=>i+1===a.hi?'<strong style="background-color:rgba(182,66,90,0.14);font-weight:700;">'+escape(line)+'</strong>':escape(line)).join('<br>');
  return [
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(a.title)+'</title>',
    '<meta name="color-scheme" content="light dark"><style>body{margin:0 auto;max-width:395px;padding:29px 21px 32px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;background:#fff;color:#292629;-webkit-font-smoothing:antialiased;}@media(prefers-color-scheme:dark){body{background:#191919;color:#dfdfdf}}</style></head><body>',
    '<section style="margin:0;padding:0;text-align:left;">',
    '<p style="margin:0 0 23px;line-height:1;text-align:left"><img src="'+heading+'" alt="'+a.stamp+'" style="width:'+dateWidth+'px;max-width:48%;height:auto;display:inline-block;vertical-align:middle;"><span style="font-size:13px;letter-spacing:1.2px;margin-left:15px;vertical-align:middle;opacity:0.84;">今天你喝了吗？</span></p>',
    ...a.story.map((p,i)=>para(lines(p),i===a.story.length-1?0:15)),
    '<section style="margin:27px 0 31px;padding:0 0 0 14px;border-left:2px solid #b65369;text-align:left;">',
    '<p style="margin:0 0 10px;line-height:1.9;font-family:\'Songti SC\',STSong,\'Noto Serif CJK SC\',serif;font-size:18px;letter-spacing:0.7px;">'+verse+'</p>',
    '<p style="margin:0;opacity:0.8;letter-spacing:0.5px;font-size:12px;line-height:1.6;">'+lines(a.credit)+'</p></section>',
    '<p style="margin:0 0 2px;font-size:19px;line-height:1.65;letter-spacing:0.6px;"><strong><span style="color:#b65369;">今晚这杯</span>'+escape(a.wine.slice(4))+'</strong></p>',
    '<p style="margin:0 0 13px;font-family:Georgia,serif;font-style:italic;font-size:14px;line-height:1.55;letter-spacing:0.2px;opacity:0.84;">'+escape(a.original)+'</p>',
    '<p style="margin:17px 0 20px;text-align:center;line-height:1"><img src="'+bottle+'" alt="'+escape(alt||a.wine.split('　').slice(1).join('　')+'插画')+'" style="width:100%;display:block;height:auto;"></p>',
    ...a.details.map((p,i)=>para(lines(p),i===a.details.length-1?28:15)),
    para(lines(a.bridge),12),
    para('<strong style="font-size:17px;">'+lines(a.last)+'</strong>',0),
    '<p style="margin:32px 0 0;opacity:0.8;letter-spacing:0.4px;font-size:12px;line-height:1.7;">'+lines(a.sources)+'</p>',
    '</section></body></html>\n'
  ].join('\n');
}

async function main(){
  const {values:v,positionals:paths}=parseArgs({options:{replace:{type:'boolean'},highlight:{type:'string'},alt:{type:'string'}},allowPositionals:true});
  ok(paths.length===1,'用法　node render.mjs YYYY-MM-DD [--highlight 2] [--alt 图片描述] [--replace]');
  const dir=resolve(paths[0]), a=prepare(dir,v.highlight);
  const files=['article.html','date.png','article.png','article-dark.png'];
  ok(v.replace||files.every(n=>!existsSync(join(dir,n))),'已有排版稿。核对后用 --replace 仅重新生成排版文件。');
  for(const name of ['cover.png','wine.png']){
    const data=readFileSync(join(dir,name));
    ok(data.length>24 && data.subarray(0,8).toString('hex')==='89504e470d0a1a0a',name+' 必须是 PNG');
    const w=data.readUInt32BE(16), h=data.readUInt32BE(20);
    if(name==='cover.png' && Math.abs(w/h-2.35)>0.12)console.warn('封面宽高比偏离 2.35∶1，请检查裁切');
  }
  const lib=join(homedir(),'.local','share','tonights-glass');
  const fontFile=process.env.BOOKERLY_FONT || join(lib,'Bookerly-Regular.ttf');
  const font=existsSync(fontFile)?readFileSync(fontFile).toString('base64'):'';
  if(!font) console.warn('未提供 Bookerly 字体文件，日期会使用本机衬线字体。');
  const local=createRequire(join(lib,'local.cjs'));
  let chromium;
  try { ({chromium}=local('playwright-core')); }
  catch { throw new Error('缺少 playwright-core，请先按安装说明准备本地排版环境。'); }
  const bin=[process.env.TONIGHTS_GLASS_BROWSER,
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'
  ].find(p=>p&&existsSync(p));
  ok(bin,'找不到 Edge 或 Chrome，可用 TONIGHTS_GLASS_BROWSER 指定浏览器程序路径');
  const browser=await chromium.launch({executablePath:bin,headless:true,args:['--disable-background-networking','--no-first-run']});
  const tmp=mkdtempSync(join(dir,'.compose-'));
  async function page(width,height,scale,doc){
    const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,colorScheme:'light',offline:true,serviceWorkers:'block'});
    await p.route('**/*',r=>r.abort());
    await p.setContent(doc);
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
    return p;
  }
  try{
    const face=font?'@font-face{font-family:Bookerly;src:url(data:font/ttf;base64,'+font+') format("truetype");font-weight:400;font-style:normal;font-display:block;}':'';
    const header=html('<style>'+face+
      'body{margin:0;background:transparent;color:#b65369;-webkit-font-smoothing:antialiased;}'+
      'b{display:inline-block;font:400 42px/49px Bookerly,serif;letter-spacing:-.65px;font-variant-numeric:lining-nums proportional-nums;font-feature-settings:"lnum" 1,"pnum" 1;padding:0 2px}</style><b>'+a.stamp+'</b>');
    const h=await page(348,49,4,header);
    ok(await h.evaluate(hasFont=>(!hasFont||[...document.fonts].some(f=>f.family==='Bookerly'&&f.status==='loaded'))&&document.body.scrollWidth<=348,!!font),'Bookerly 未加载或题头超宽');
    const dateWidth=Math.ceil((await h.locator('b').boundingBox()).width);
    await h.screenshot({path:join(tmp,'date.png'),omitBackground:true,clip:{x:0,y:0,width:dateWidth,height:49}});await h.close();
    const out=compose(a,pic(join(tmp,'date.png')),pic(join(dir,'wine.png')),v.alt,dateWidth);
    writeFileSync(join(tmp,'article.html'),out);
    for(const w of [320,375,390,430]){
      const p=await page(w,650,w===390?3:1,out);
      const status=await p.evaluate(()=>{
        const poem=document.querySelector('section section p');
        return {width:document.body.scrollWidth,images:document.images.length,
          wrap:Math.round(poem.getBoundingClientRect().height/parseFloat(getComputedStyle(poem).lineHeight))};
      });
      ok(status.width===w&&status.images===2,'正文超宽或缺图，宽度 '+w);
      if(status.wrap>a.poem.length)console.warn(w+' px 下诗句会折行，请复核');
      if(w===390)await p.screenshot({path:join(tmp,'article.png'),fullPage:true});
      await p.emulateMedia({colorScheme:'dark'});
      ok(await p.evaluate(()=>getComputedStyle(document.body).backgroundColor==='rgb(25, 25, 25)'&&document.body.scrollWidth===innerWidth),'深色预览未通过');
      if(w===390)await p.screenshot({path:join(tmp,'article-dark.png'),fullPage:true});
      await p.close();
    }
    for(const name of files)renameSync(join(tmp,name),join(dir,name));
    console.log('本地排版完成　'+a.title+'　请查看 '+join(dir,'article.png'));
  } finally {await browser.close();rmSync(tmp,{force:true,recursive:true});}
}
main().catch(e=>{console.error(e.message.slice(0,360));process.exitCode=1;});
