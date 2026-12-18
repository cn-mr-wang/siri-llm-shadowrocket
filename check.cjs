const vm=require("node:vm"),fs=require("node:fs"),assert=require('node:assert/strict');
const js=new vm.Script(fs.readFileSync(__dirname+'/SiriLLM-v4.js','utf8'));
const stages=[];let peak=0;const store={},bytes=Buffer.alloc(385000); Buffer.from('89504e470d0a1a0a0000000d49484452','hex').copy(bytes);bytes.writeUInt32BE(1152,16);bytes.writeUInt32BE(864,20);
let broken=false,mode='draw',calls=[];
const chat='gemini-4-neon',draw='gemini-nano-banana-3';
const args={Provider:"gemini",GeminiKey:"mock-only",GeminiModel:chat,ImageProvider:"gemini",ImageModel:draw,LogLevel:"INFO"};
function run(url,body,headers={}){return new Promise((resolve,reject)=>{
const env={console,setTimeout,clearTimeout,$rocket:{},$argument:Object.entries(args).map(([k,v])=>k+'="'+v+'"').join('&'),$request:{url,method:body?'POST':'GET',body:JSON.stringify(body),headers},
$persistentStore:{read:k=>store[k],write:(v,k)=>{if(k==="SiriLLMStage41")stages.push(v);if(k.startsWith("SiriLLMImage_"))peak=Math.max(peak,v.length);if(broken&&k.startsWith('SiriLLMImage_'))return false;store[k]=v;return true}},
$httpClient:{post:(req,cb)=>{
const image=req.url.includes(draw);
calls.push(image?draw:JSON.parse(req.body).model);
const data=image?{candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:bytes.toString('base64')}}]}}]}:{choices:[{message:mode==='draw'?{content:'',tool_calls:[{function:{name:'generate_image',arguments:'{"prompt":"penguin","caption":"ok"}'}}]}:{content:'hello'}}]};
cb(null,{status:200,headers:{}},JSON.stringify(data))}},
$done:p=>resolve(p.response)};
Promise.resolve(js.runInNewContext(env,{timeout:3000})).catch(reject)
})}
const state=()=>JSON.parse(store.SiriLLM).history[0];
const ask=(text="画企鹅")=>run("https://prod-yabuli.qianwen.com/v1/sessions/responses",{input:[{type:"message",message:{role:"user",content:[{type:"text",text}]}}]});
(async()=>{
const r=await ask();console.log(state());assert.deepEqual(calls,[chat,draw]);assert.equal(state().drawModel,draw);assert(state().ok);assert.equal(state().size,bytes.length);
const url=r.body.match(/https:[^" ]+?\.png/)[0];const id=state().cacheId;
const pic=await run(url);assert.equal(pic.status,200);assert(bytes.equals(Buffer.from(pic.body)));assert.match(state().step,/原版 Uint8Array/);
const link=(await run('https://oauth2-open.qianwen.com/gateway/oauth/banned')).headers.Location;
const page=await run(link);assert(page.body.includes('最近请求 · V'));assert(page.body.includes("Shadowrocket"));
for(const tag of page.body.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(tag[1]);
const api=link.split('?')[0]+'api/state';
const view=async()=>JSON.parse((await run(api,{},{"X-Siri-Token":link.split('?t=')[1]})).body);
let stat=await view();assert.equal(stat.history[0].drawModel,draw);assert.equal(stat.history[0].model,chat);
assert.equal(stat.version,'4.26');assert.equal(stat.history[0].version,stat.version);
assert.equal(stat.stats.samples,1);
const currentStage=store.SiriLLMStage41;
store.SiriLLMStage41='19:22 · 请求端 4.17 · 等待模型';
assert.match((await view()).stage,/上次请求来自旧版.*4\.17/);
store.SiriLLMStage41=currentStage;
assert.match((await view()).stage,/最近状态/);
const keepState=store.SiriLLM;
store.SiriLLM=JSON.stringify({...JSON.parse(keepState),images:[]});
assert.equal((await view()).history[0].previewAt,null);
store.SiriLLM=keepState;
const preview=await run(api.replace("api/state","api/preview"),{at:state().t},{"X-Siri-Token":link.split("?t=")[1]});assert.equal(JSON.parse(preview.body).b64,bytes.toString("base64"));assert.equal((await run(api.replace("api/state","api/preview"),{at:state().t})).status,401);
delete store['SiriLLMImage_'+id+'_1'];assert.equal((await run(url)).status,404);assert.match((await view()).history[0].step,/缓存缺失/);
for(const prompt of ["帮我画一条狗","直接画图，小企鹅"]){
 calls=[];const direct=await ask(prompt); assert.deepEqual(calls,[draw]);assert.equal(state().model,"直绘");assert(direct.body.includes(state().cacheId));assert.match((await view()).stage,/图片响应已构造/);
}
calls=[];
const probe=await ask("测试公网图片。");
assert.deepEqual(calls,[]);
assert(probe.body.includes("image_generator_image"));
assert(probe.body.includes("https://raw.githubusercontent.com/github/explore/main/topics/python/python.png"));
assert.equal(state().cacheId,undefined);
assert.equal(state().ok,true);
const inline=await ask("测试内嵌图片");
assert.deepEqual(calls,[]);
assert.equal(state().drawModel,"内嵌图片测试");
assert.equal(state().ok,true);
assert(!inline.body.includes("raw.githubusercontent.com"));
const png=Buffer.from(inline.body.match(/data:image\/png;base64,([a-zA-Z0-9+/=]+)/)[1],"base64");
assert.equal(png.readUInt32BE(16),288);
assert.equal(png.readUInt32BE(20),288);
assert.equal(png.subarray(-8,-4).toString(),"IEND");
const tiny=await ask("测试小图片");
assert(tiny.body.includes("data:image/png;base64,") && tiny.body.length < inline.body.length);
const local=await ask("测试本地图片");
assert.equal(state().drawModel,"本地图片测试");
const localURL=local.body.match(/https:[^" ]+?\.png/)[0];
assert(localURL.includes(state().cacheId));
assert(png.equals(Buffer.from((await run(localURL)).body)));
assert.deepEqual(calls,[]);
broken=true;await ask();assert.equal(state().ok,false);assert.match(state().error,/存储/);
mode='text';await ask();assert.equal(state().kind,'text');assert(!state().drawModel);
assert(stages.some(x=>x.includes("请求端 4.26")));assert(peak>60000 && peak<61000);assert(stages.some(x=>x.includes("缓存完成")));assert(page.body.includes("最近请求 · V"));const source=fs.readFileSync(__dirname+'/SiriLLM-v4.js','utf8');
const exportFile=vm.runInNewContext(source.slice(source.indexOf("const originalFile="),source.indexOf("const previewButton=entry"))+"\noriginalFile",{File,atob});
for(const [mime,ext,original] of [["image/png","png",png],["image/jpeg","jpg",bytes],["image/webp","webp",bytes]]){
 const input={mime,b64:original.toString('base64')};
 const file=exportFile(input,{previewAt:123,size:original.length});
 assert.equal(file.type,mime);
 assert.equal(file.name,"Siri-123."+ext);
 assert.deepEqual(Buffer.from(await file.arrayBuffer()),original);
 assert.throws(()=>exportFile(input,{size:original.length+1}));
}
assert.throws(()=>exportFile({mime:"text/html",b64:"AAAA"},{}));
broken=false;
const call=async(action,body)=>JSON.parse((await run(api.replace("api/state","api/"+action),body,{"X-Siri-Token":link.split("?t=")[1]})).body);
const clean=(scope,params={})=>call("cache-manage",{scope,...params});
assert.equal((await run(api.replace("api/state","api/cache-manage"),{scope:"all"})).status,401);
// Exercise panel actions with an in-memory DOM, no network or actual download.
const controls=[];
let downloaded;
function h(tag,props,...kids){
 const node={...props,childNodes:kids,replaceChildren(...next){this.childNodes=next},remove(){},click(){}};
 if(props?.onclick)controls.push({text:kids[0],click:props.onclick});
 return node;
}
const env={view:await view(),api:call,File,atob,ui:{},ask:async()=>true,toast(){},renderOne(){},applyRuntime(v){env.view=v},
 navigator:{},document:{body:{append(){}}},URL:{createObjectURL(f){downloaded=f;return 'blob:mock'}},setTimeout(){},
 h,SEP:' · ',linkButton:(text,onclick)=>h('button',{onclick},text),button:({text,onclick})=>h('button',{onclick},text)};
for(const name of ['foot','row','label','grow','card','list','staticRow','actionRow'])env[name]=(...kids)=>h(name,{},...kids);
const panel=source.slice(source.indexOf('const originalFile='),source.indexOf('const logRow = entry'))+
 source.slice(source.indexOf('const space=n=>'),source.indexOf('const maintenanceCard ='))+
 ';galleryCard();cacheCard();retentionCard();';
vm.runInNewContext(panel,env);
const press=async text=>controls.find(c=>c.text===text).click();
await press('清除请求记录');
assert.equal(env.view.history.length,0);
await press('查看与保存原图');
await press('下载原图');
assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()),png);

const old=JSON.parse(store.SiriLLM);
const latestID=old.images.at(-1).id;
old.images=old.images.map(({id,n})=>({id,n}));
store.SiriLLM=JSON.stringify(old);
store.SiriLLMSessions=JSON.stringify({demo:{t:Date.now(),messages:[]}});
store.SiriLLMSettings=JSON.stringify({GeminiKey:"mock-secret",GeminiModel:chat});
const settingsBefore=store.SiriLLMSettings;
const cache=(await view()).localCache;
assert.equal(cache.gallery[0].id,latestID);
assert.equal(cache.sessions,1);
assert(cache.total>cache.bytes&&cache.bytes>0);
assert.equal((await clean("policy",{count:0,days:0,mb:12})).ok,false);
assert.equal((await clean("logs")).history.length,0);
assert.equal((await view()).localCache.sessions,1);
assert.equal((await call("preview",{id:latestID})).b64,png.toString('base64'));
assert.equal((await clean("memory")).localCache.sessions,0);
assert.equal((await view()).localCache.gallery.length,cache.gallery.length);
assert.equal((await clean("policy",{count:1,days:1,mb:12})).localCache.gallery.length,1);
assert(store['SiriLLMImage_'+latestID]);
const aged=JSON.parse(store.SiriLLM);
aged.images[0].t-=2*86400000;store.SiriLLM=JSON.stringify(aged);
assert.equal((await view()).localCache.gallery.length,0);
assert.equal(store['SiriLLMImage_'+latestID],"");
await ask("测试本地图片");
const again=state().cacheId;
assert.equal((await clean("one",{id:again})).localCache.gallery.length,0);
assert.equal((await call("preview",{id:again})).ok,false);
await ask("测试本地图片");
assert.equal((await clean("images")).localCache.gallery.length,0);
assert((await view()).history.length);
await ask("测试本地图片");
store.SiriLLMSessions='{"demo":{}}';
store.SiriLLM=JSON.stringify({...JSON.parse(store.SiriLLM),balance:{text:"test"}});
const cleared=await clean("all");
assert.equal(cleared.history.length+cleared.localCache.sessions+cleared.localCache.gallery.length,0);
assert.equal(JSON.parse(store.SiriLLM).balance,undefined);
assert.equal(cleared.localCache.policy.count,1);
assert.equal(store.SiriLLMSettings,settingsBefore);
assert(!Object.keys(store).some(k=>k.startsWith("SiriLLMImage_")&&store[k]));
// Simulate a full gallery using the stored encoded lengths.
const fake=["a","b"].map(v=>({id:v.repeat(32),n:1,bytes:7*1048576,t:Date.now()}));
store.SiriLLM=JSON.stringify({...JSON.parse(store.SiriLLM),images:fake,retention:{count:5,days:0,mb:12}});
for(const item of fake)store["SiriLLMImage_"+item.id]="{}";
assert.deepEqual((await view()).localCache.gallery.map(x=>x.id),[fake[1].id]);
assert(!store["SiriLLMImage_"+fake[0].id]);
console.log("PASS",peak)
})().catch(e=>{console.error(e);process.exitCode=1})
