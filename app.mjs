import{cameraDay,aggregate,parseSummary}from'./core.mjs?v=h4-20261231-2';
const $=id=>document.getElementById(id);let rows=[],batches=new Map(),photoHashes=new Set(),mode='',token=0,info={};
const inWeChat=/MicroMessenger/i.test(navigator.userAgent);
$('environment').textContent=inWeChat?'你正在微信中。建议首次导入前，右上角菜单选择“在浏览器打开”，iPhone 选 Safari，安卓选 Chrome。微信可能限制选框；实际返回数量会显示在下方，不能据此推定系统上限。切换浏览器不会带走当前内存中的结果。':'iPhone：照片图库与“文件”中的文件夹是两个入口。目录能否选择由 Safari / 系统版本决定；网页不会自动获得整个相簿。';
const pageUrl=location.href.split(/[?#]/)[0];const entry=document.createElement('a');entry.href=pageUrl;entry.textContent=location.protocol==='file:'?'离线单文件（无需同网）':pageUrl;$('lan').replaceChildren(entry);$('qr').hidden=true;
$('refresh').href=pageUrl+'?v=h4-20261231-2';
$('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText(pageUrl);$('linkStatus').textContent='已复制。请在首次导入前粘贴到 Safari / Chrome 打开。';}catch{$('linkStatus').textContent='浏览器未允许复制，请长按下方当前入口复制，在首次导入前用 Safari / Chrome 打开。';}};
function render(){try{const r=aggregate(rows,+$('year').value);$('report').hidden=false;$('reportYear').textContent=$('year').value;$('total').textContent=r.total.toLocaleString();$('days').textContent=r.days;$('months').replaceChildren(...r.months.map((n,i)=>{let el=document.createElement('div');el.className='month';el.textContent=`${i+1}月 `;let b=document.createElement('b');b.textContent=n;el.append(b);return el;}));$('scope').textContent=mode==='summary'?`来源：${batches.size} 个摘要批次；时区 ${info.timezone}；仅含日期与数量，无法核验原图或检测跨批照片重复。`:`来源：${info.source||'未选择'}；选框本次返回 ${info.lastReturned||0} 个文件，累计返回 ${info.selected||0} 个，已处理 ${info.processed||0} 个；跨批字节去重后累计 ${rows.length.toLocaleString()} 张有日期图像，其中所选年份 ${r.total.toLocaleString()} 张。目录与照片多选混合追加，不代表完整图库。`;$('warnings').textContent=mode==='summary'?'摘要未提供缺失元数据、HEIC、坏文件或原图重复信息，不能把未知当作零。':`其他年份 ${r.outside} 张；无拍摄日期 ${info.missing||0}；解析错误 ${info.bad||0}；累计重复文件 ${info.duplicate||0}；非照片 ${info.skipped||0}；过大 ${info.large||0}；修改日期估算 ${info.estimated||0}；HEIC/HEIF ${info.heic||0}（无法读日期计入缺失）。`;}catch(e){$('status').textContent=e.message;}}
$('year').onchange=render;
async function photos(files,source){
 if(!files.length)return;
 const run=++token,start=performance.now(),fallback=$('mtime').checked;
 if(mode!=='photos'){rows=[];batches.clear();photoHashes=new Set();info={};}
 mode='photos';info.source=source;info.lastReturned=files.length;info.selected=(info.selected||0)+files.length;
 let processed=0,added=0;
 $('status').textContent=`开始追加：选框本次返回 ${files.length} 个文件。先前照片结果保留。`;
 $('selectionDetails').textContent=`本次选框实际交回 ${files.length} 个文件。若少于预期，网页无法补读未交回项目；可继续选下一批，或清空后在 Safari / Chrome 重新开始。`;
 $('progress').max=files.length;$('progress').value=0;render();
 for(const file of files){if(run!==token)return;let outcome='';try{
  if(!/\.(jpe?g|png|heic|heif|webp|avif|tiff?)$/i.test(file.name)){outcome='skipped';continue;}
  if(file.size>64*1024*1024){outcome='large';continue;}
  const bytes=await file.arrayBuffer();if(run!==token)return;
  const hex=window.sha256(bytes);if(photoHashes.has(hex)){outcome='duplicate';continue;}
  let date=null;try{const exif=await exifr.parse(bytes,{pick:['DateTimeOriginal','CreateDate'],reviveValues:false,translateValues:false,gps:false});date=cameraDay(exif?.DateTimeOriginal)||cameraDay(exif?.CreateDate);}catch{outcome='bad';continue;}
  if(run!==token)return;
  if(!date&&fallback&&file.lastModified){date=cameraDay(new Date(file.lastModified));info.estimated=(info.estimated||0)+1;}
  if(/\.(heic|heif)$/i.test(file.name))info.heic=(info.heic||0)+1;
  if(date){rows.push({date,count:1});photoHashes.add(hex);added++;}else outcome='missing';
 }catch{outcome='bad';}finally{
  if(run!==token)return;
  if(outcome)info[outcome]=(info[outcome]||0)+1;
  processed++;info.processed=(info.processed||0)+1;$('progress').value=processed;
  $('status').textContent=`追加中 ${processed}/${files.length}；本次新增 ${added} 张有日期照片，累计 ${rows.length.toLocaleString()} 张。`;
  if(processed%20===0){render();await new Promise(r=>setTimeout(r,0));}
 }}
 if(run!==token)return;render();$('status').textContent=`本批完成：选框返回 ${files.length} 个，本次新增 ${added} 张，累计 ${rows.length.toLocaleString()} 张有日期照片。${((performance.now()-start)/1000).toFixed(2)} 秒。可继续添加，重复批次不会重复计数。`;
}
for(const [id,label]of[['folder','整文件夹（含子目录）'],['photos','照片里继续添加'],['iphonePhotos','iPhone 照片里继续添加']]){$(id).onchange=e=>{const files=[...e.target.files];e.target.value='';photos(files,label).catch(e=>{$('status').textContent='本批中断，已处理与先前结果保留：'+e.message;render();});};}
$('summary').onchange=async e=>{const files=[...e.target.files];e.target.value='';if(!files.length)return;const run=++token;try{const next=mode==='summary'?new Map(batches):new Map();for(const f of files){if(f.size>5e6)throw Error('摘要超过 5MB');const s=parseSummary(await f.text());if(run!==token)return;if(next.has(s.batch)){if(JSON.stringify(next.get(s.batch))===JSON.stringify(s))continue;throw Error('相同批次 ID 内容冲突');}for(const old of next.values()){if(old.year!==s.year||old.timezone!==s.timezone)throw Error('一次只允许同一年份、同一时区');if(old.rows.some(a=>s.rows.some(b=>a.date===b.date)))throw Error('摘要日期重叠，请按不重叠月份生成');}next.set(s.batch,s);}const candidateRows=[...next.values()].flatMap(s=>s.rows);aggregate(candidateRows,[...next.values()][0]?.year||2026);batches=next;mode='summary';rows=candidateRows;photoHashes.clear();info={timezone:[...batches.values()][0]?.timezone};$('year').value=[...batches.values()][0]?.year||2026;render();$('status').textContent='摘要导入完成。相同批次不会重复累计；不同批次禁止日期重叠。';}catch(err){$('status').textContent='摘要未导入，先前结果保留：'+err.message;}};
$('cancel').onclick=()=>{++token;$('status').textContent='已停止追加，先前批次与本次已处理照片保留。';render();};
$('clear').onclick=()=>{++token;rows=[];batches.clear();photoHashes.clear();info={};mode='';for(const id of['photos','iphonePhotos','folder','summary'])$(id).value='';$('report').hidden=true;$('progress').value=0;$('selectionDetails').textContent='';$('status').textContent='已清空内存中的统计。';};
