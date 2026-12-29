#!/usr/bin/env node
// 《今天你喝了吗？》本机草稿命令。默认离线；只连微信服务端 API。
import { readFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { createRequire } from 'node:module';

function decodePng(raw,name) {
  const local = createRequire(join(homedir(),'.local','share','tonights-glass','local.cjs'));
  let PNG;
  try { ({PNG}=local('pngjs')); }
  catch { throw new Error('缺少 pngjs，请按技能说明安装本地排版依赖'); }
  check(raw.length>=33 && raw.readUInt32BE(16)*raw.readUInt32BE(20)<=40000000, name+' 图像尺寸异常');
  try { PNG.sync.read(raw,{checkCRC:true}); }
  catch { throw new Error(name+' 图片损坏或无法解码，请替换原图'); }
}

function check(ok, message) { if (!ok) throw new Error(message); }
const titleKey = value => (value || '').normalize('NFKC').replace(/\s/g, '');
const unescapeHtml = text => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
const visibleText = html => unescapeHtml((html || '').replace(/<[^>]*>/g, '').replace(/&nbsp;|\s/g, ''));
const imageTags = /(<img\b[^>]*?\ssrc=)(["'])(.*?)\2/gi;
const issueDay = title => titleKey(title).match(/^(\d{1,2})月(\d{1,2})日\|今晚这杯[,，]/)?.slice(1).map(Number).join('.');
function dateOf(iso) {
  const date=new Date(iso);
  check(/^\d{4}-\d\d-\d\d$/.test(iso) && !isNaN(date) && date.toISOString().slice(0,10)===iso,'请使用有效的 YYYY-MM-DD 日期');
  return date;
}
const shortDay = d => (d.getUTCMonth()+1)+'.'+d.getUTCDate();

// 只为传输生成临时 PNG，保留透明度和模板的 img 样式。
function image(folder, name, limit) {
  const file = join(folder, name);
  const raw = readFileSync(file);
  check(raw.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', name + ' 不是 PNG');
  decodePng(raw,name);
  if (raw.length < limit) return raw;
  check(existsSync('/usr/bin/sips'), name+' 超限。请先按微信要求导出较小 PNG，并重新排版。');
  const scratch = mkdtempSync(join(tmpdir(), 'wx-draft-'));
  try {
    const output = join(scratch, name);
    for (const size of [900, 740, 600]) {
      execFileSync('/usr/bin/sips', ['-Z', String(size), file, '--out', output], {stdio:'ignore'});
      const png = readFileSync(output);
      if (png.length < limit) {decodePng(png,name); return png;}
    }
    throw new Error(name + ' 超过微信图片限制');
  } finally { rmSync(scratch, {recursive:true, force:true}); }
}

function prepare(folder) {
  const copy = readFileSync(join(folder,'copy.txt'),'utf8').replaceAll('\r','');
  const [ ,title, digest, header, text ] = copy.match(/^标题\n([^\n]+)\n+摘要\n([^\n]+)\n+正文\n+([^\n]+)\n+([\s\S]+)$/) || [];
  check(title && digest && [...title].length <= 32 && [...digest].length <= 120, '请核对 copy.txt 标题、摘要及正文格式');
  const day=shortDay(dateOf(basename(folder)));
  check(header===day+'　今天你喝了吗？' && issueDay(title)===day,'日期目录、标题和正文题头须对应同一天');
  const source = readFileSync(join(folder,'article.html'),'utf8');
  const body = source.match(/<body\b[^>]*>([\s\S]+?)<\/body>/i)?.[1]?.trim();
  check(body && !/<(?:script|iframe|style|object|embed)\b|\son\w+\s*=/i.test(body),'需要静态内联排版正文');
  check(title === unescapeHtml(source.match(/<title>(.*?)<\/title>/i)?.[1] || ''), 'HTML 与文字稿标题不同');
  const payloadText = visibleText(body);
  const expectedText = text.replace(/\s/g,'');
  check(payloadText === expectedText || payloadText === '今天你喝了吗？'+expectedText, 'HTML 与文字稿正文不同，请同步后再上传');
  const tags = [...body.matchAll(imageTags)];
  check(tags.length === 2, '本模板需要题头和酒款插画各一张');
  const images = ['date.png','wine.png'].map((name,i) => {
    const src = tags[i][3];
    check(src === name || src === './'+name || src === 'data:image/png;base64,'+readFileSync(join(folder,name)).toString('base64'), '正文图片与 '+name+' 不匹配');
    return {name, bytes:image(folder,name,1_000_000)};
  });
  const cover = {name:'cover.png', bytes:image(folder,'cover.png',10_000_000)};
  function content(urls) {
    let n=0;
    const html=body.replace(imageTags, (_,tag,q)=>tag+q+urls[n++].replaceAll('&','&amp;')+q);
    check(!/data:image|file:\/\//i.test(html) && [...html].length<20000 && Buffer.byteLength(html)<1_000_000, '正文包含本地链接或超限');
    return html;
  }
  const sample=content(images.map(({name})=>'https://mmbiz.qpic.cn/'+name));
  console.log(title+'\n正文约 '+Buffer.byteLength(sample)+' 字节（图片地址为估算值）');
  console.log([...images,cover].map(a=>a.name+' '+a.bytes.length+' B').join('　'));
  return {title,digest,images,cover,content};
}

async function credentials() {
  let id=process.env.WECHAT_MP_APPID || process.env.WECHAT_APP_ID;
  let key=process.env.WECHAT_MP_APPSECRET || process.env.WECHAT_APP_SECRET;
  const file=join(homedir(),'.config','tonights-glass','keychain.json');
  if (!id && !key && existsSync(file)) {
    let settings;
    try { settings=JSON.parse(readFileSync(file,'utf8')); }
    catch { throw new Error('请检查本地钥匙串配置文件格式'); }
    const {service,appIdFile}=settings || {};
    check(process.platform==='darwin' && typeof service==='string' && service && typeof appIdFile==='string','请检查本机钥匙串配置');
    id=readFileSync(resolve(homedir(),appIdFile),'utf8').trim();
    check(/^wx[a-z0-9]{16}$/i.test(id),'本机保存的 AppID 格式不正确');
    const entry=spawnSync('/usr/bin/security', ['find-generic-password','-s',service,'-a',id,'-w'],
      {encoding:'utf8',stdio:['ignore','pipe','ignore']});
    check(entry.status===0 && entry.stdout?.trim(),'未能读取公众号钥匙串项目，请检查钥匙串是否已解锁。');
    key=entry.stdout.trim();
  }
  if ((!id || !key) && process.stdin.isTTY) {
    const silent = new Writable({write(_buf,_enc,done){done();}});
    const rl=createInterface({input:process.stdin,output:silent,terminal:true});
    rl.once('SIGINT',()=>rl.close());
    try {
      for (const field of ['AppID','AppSecret']) {
        if (field==='AppID' ? id : key) continue;
        process.stderr.write('公众号 '+field+'（隐藏输入，仅本次使用） ');
        const answer=(await rl.question('')).trim();
        process.stderr.write('\n');
        if(field==='AppID') id=answer; else key=answer;
      }
    } finally {rl.close();}
  }
  check(id && key, '缺少公众号 AppID / AppSecret。请在自己的终端输入或配置本机环境变量。');
  return {appid:id,secret:key,grant_type:'client_credential',force_refresh:false};
}

async function wechat(endpoint, payload, accessToken) {
  const url=new URL('https://api.weixin.qq.com/cgi-bin/'+endpoint);
  if(accessToken) url.searchParams.set('access_token',accessToken);
  const file=payload instanceof FormData;
  let data;
  try {
    const res=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:file?{}:{'Content-Type':'application/json; charset=utf-8'},body:file?payload:JSON.stringify(payload)});
    if(!res.ok) throw Error();
    data=await res.json();
  } catch {throw new Error(endpoint+' 请求或响应异常，未自动重试。');}
  if(Number(data?.errcode)){
    const code=Number(data.errcode);
    const help={40164:'请核对 API IP 白名单',61004:'请核对 API IP 白名单',89503:'请管理员在微信确认本机出口 IP',40243:'开发密钥已冻结',40125:'请核对开发密钥',40013:'请核对 AppID',48001:'接口未授权',40009:'图片超过限制',45009:'调用超限'};

    throw new Error(endpoint+' 微信错误 '+code+' '+(help[code]||'请核对接口权限及参数'));
  }
  return data;
}

// 标题没有年份。不同年同月日也提示人工核对，不拿草稿修改时间推断发稿日。
async function listDrafts(api) {
  const drafts=[];
  for(let offset=0;;) {
    const page=await api('draft/batchget',{offset,count:20,no_content:1});
    const entries=page.item || [];
    check(Number.isSafeInteger(page.total_count) && Array.isArray(entries),'无法确认草稿列表，停止写入');
    for(const item of entries){
      check(item.media_id && Array.isArray(item.content?.news_item),'无法读取草稿标题，停止写入');
      for(const a of item.content.news_item) {
        check(typeof a.title==='string','草稿标题缺失，停止写入');
        drafts.push({title:a.title,id:item.media_id,day:issueDay(a.title)});
      }
    }
    offset+=entries.length;
    if(offset>=page.total_count) return drafts;
    check(entries.length>0,'草稿列表不完整，停止写入');
  }
}

function plan(start,end,drafts) {
  for(const date=new Date(start);date<=end;date.setUTCDate(date.getUTCDate()+1)) {
    const iso=date.toISOString().slice(0,10);
    const folder=resolve(iso);
    const present=['copy.txt','readme.md','cover.png','wine.png','date.png','article.html','article.png'].filter(name=>existsSync(join(folder,name)));
    const local=!existsSync(folder)?'未备稿':present.length===7?'本地稿件齐全':'本地待补齐';
    const candidates=drafts.filter(d=>d.day===shortDay(date));
    const cloud=candidates.length?'微信已有同月日草稿，先核对：'+candidates.map(d=>d.title).join(' / '):'微信未查到同月日栏目稿';
    console.log([iso,local,cloud].join('　'));
  }
}

// 微信回读时通常把 src 换成 data-src。按 img 标签计数，避免双属性重复计数。
async function verifyDraft(api,media_id,doc,coverId) {
  const result=await api('draft/get',{media_id});
  const entry=result.news_item?.[0];
  check(result.news_item?.length===1 && entry.title===doc.title,'草稿篇数或标题不符。');
  check(entry.digest===doc.digest,'草稿摘要不符。');
  // 后台编辑过的草稿可能仅保留 thumb_url，不再返回 thumb_media_id。
  check(coverId ? entry.thumb_media_id===coverId :
    (entry.thumb_media_id || /^https?:\/\/mmbiz\.(?:qpic|qlogo)\.cn\//i.test(entry.thumb_url||'')),'草稿封面素材不符。');
  const local=doc.content(doc.images.map(a=>a.name));
  check(entry.content && visibleText(entry.content)===visibleText(local),'草稿正文文字不符。');
  const tags=entry.content.match(/<img\b[^>]*>/gi) || [];
  const sources=tags.map(tag=>tag.match(/\sdata-src\s*=\s*["']([^"']+)["']/i)?.[1] ||
    tag.match(/\ssrc\s*=\s*["']([^"']+)["']/i)?.[1]);
  check(tags.length===doc.images.length && sources.every(s=>/^https?:\/\//i.test(s||'')) &&
    new Set(sources).size===doc.images.length,'请检查草稿题头和酒款插画。');
  if (/font-family:[^;]*Songti/i.test(local)) {
    const verse=entry.content.match(/<p\b[^>]*font-family:[^>]*Songti[^>]*>[\s\S]*?<\/p>/i)?.[0] || '';
    check(/font-size:\s*18px/i.test(verse) && /background(?:-color)?:\s*(?:#fbeae6|rgb\(251,\s*234,\s*230\)|rgba\(182,\s*66,\s*90,\s*0?\.14\))/i.test(verse),'请检查微信是否保留了诗句宋体样式与浅粉高亮。');
  }
  console.log('草稿回读通过，标题、摘要、正文文字一致，封面及两张正文图均已保存。未发表、未群发。');
}

async function run() {
  const [dir,mode='--dry-run',...rest]=process.argv.slice(2);
  if(dir==='--plan') {
    check(rest.length===1,'用法：node wechat-draft.mjs --plan 开始日期 结束日期');
    const start=dateOf(mode),end=dateOf(rest[0]);
    check(start<=end,'开始日期晚于结束日期');
    const auth=await wechat('stable_token',await credentials());
    check(auth.access_token,'微信未返回调用凭据');
    return plan(start,end,await listDrafts((ep,payload)=>wechat(ep,payload,auth.access_token)));
  }
  if (dir==='--check' && process.argv.length===3) {
    const auth=await wechat('stable_token',await credentials());
    check(auth.access_token,'微信未返回调用凭据');
    const page=await wechat('draft/batchget',{offset:0,count:1,no_content:1},auth.access_token);
    check(Number.isSafeInteger(page.total_count),'未能确认草稿列表');
    return console.log('已通过微信凭据验证，可以读取草稿箱。没有上传或发表文章。');
  }
  check(dir && !dir.startsWith('-') && !rest.length && ['--dry-run','--check','--verify','--push'].includes(mode),
    '用法：node wechat-draft.mjs 日期目录 [--dry-run | --check | --verify | --push]');
  const doc=prepare(resolve(dir));
  if(mode==='--dry-run') return console.log('本地检查通过。未联网。');
  const auth=await wechat('stable_token',await credentials());
  check(auth.access_token,'微信未返回调用凭据');
  const api=(endpoint,payload)=>wechat(endpoint,payload,auth.access_token);
  const drafts=await listDrafts(api);
  const matches=drafts.filter(d=>titleKey(d.title)===titleKey(doc.title));
  if(mode==='--verify'){
    check(matches.length===1,'未找到唯一同名草稿，未进行任何写入。');
    return verifyDraft(api,matches[0].id,doc);
  }
  if(matches.length) return console.log('已存在同名草稿，未覆盖、未再次上传。请在草稿箱核对原稿。');
  check(!drafts.some(d=>d.day===issueDay(doc.title)),'微信已有同月日的「今晚这杯」稿件。请核对日期、年份和标题，未覆盖或新建。');
  if(mode==='--check') return console.log('可读取草稿箱，未发现同名草稿。未上传。');
  function upload(endpoint,asset) {
    const form=new FormData();
    form.append('media',new Blob([asset.bytes],{type:'image/png'}),asset.name);
    return api(endpoint,form);
  }
  const urls=[];
  for(const asset of doc.images){
    const {url}=await upload('media/uploadimg',asset);
    check(typeof url==='string' && /^https?:\/\/[^"'<>\s]+$/.test(url),'未取得正文图片地址');
    urls.push(url);
  }
  const content=doc.content(urls);
  const cover=await upload('material/add_material?type=image',doc.cover);
  check(cover.media_id,'未取得永久封面素材 ID');
  const article={article_type:'news',title:doc.title,digest:doc.digest,content,thumb_media_id:cover.media_id};
  let created=false;
  try {
    const {media_id}=await api('draft/add',{articles:[article]});
    check(media_id,'未收到草稿 ID');
    created=true;
    await verifyDraft(api,media_id,doc,cover.media_id);
  } catch(e) {
    throw new Error((created?'已写入草稿，回读未通过。':'无法确认草稿已写入。')+e.message+' 先检查草稿箱，不要重复提交。');
  }
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
