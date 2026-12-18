(function(){
const png='iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAeElEQVR4nO3PQQkAMAzAwEqqf3ObiD2OQSACLnN2v264oAEtaEALGtCCBrSgAS1oQAsa0IIGtKABLWhACxrQgga0oAEtaEALGtCCBrSgAS1oQAsa0IIGtKABLWhACxrQgga0oAEtaEALGtCCBrSgAS1oQAsa0ILHLiV28Tx6mN6LAAAAAElFTkSuQmCC';
const kind=$request.url.split('?')[0].split('/').pop();
const headers={'Cache-Control':'no-store','Content-Type':'image/png'};
function send(body,type,field){
 headers['Content-Type']=type||'image/png';
 return $done({response:{status:200,headers,[field||'body']:body}});
}
function page(png){
 const list=document.querySelector('main');
 const expected=atob(png);
 async function probe(name){
 const row=document.createElement('div');list.appendChild(row);
 row.textContent=name+' …';
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),7000);
 try{
 const r=await fetch('./'+name+'?t='+Date.now(),{cache:'no-store',credentials:'omit',signal:controller.signal});
 const blob=await r.blob(), b=new Uint8Array(await blob.arrayBuffer());
 const hex=Array.from(b.slice(0,4),x=>x.toString(16).padStart(2,'0')).join('');
 const exact=b.length===expected.length&&b.every((v,i)=>v===expected.charCodeAt(i));
 const img=new Image(),url=URL.createObjectURL(blob);
 const ok=await new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src=url});
 URL.revokeObjectURL(url);
 row.textContent=name+'  '+r.status+' · '+b.length+' B · '+(ok?'可解码':'失败')+(exact?' ✓':hex?' '+hex:'');
 if(ok)row.appendChild(img);
 row.style.color=ok?'#06734e':'#a02e29';
 }catch(e){row.textContent=name+' '+e.name}finally{clearTimeout(timer)}
 }
 (async()=>{for(const n of ['svg','latin','raw','encoded','field','data','direct','binary','bmp'])await probe(n);document.querySelector('small').textContent='已完成，请截图。✓ 表示与原 PNG 逐字节一致。'})();
}
if(kind==='index')return send('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{font:14px system-ui;margin:20px}div{padding:10px 0;border-bottom:1px solid #ddd}img{width:22px;float:right}</style><h3>本地图片自检 V4.21</h3><main></main><small>正在测试…</small><script>('+page.toString()+')("'+png+'")</script>','text/html; charset=utf-8');
if(kind==='svg')return send('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="64" height="64"><image width="64" height="64" xlink:href="data:image/png;base64,'+png+'"/></svg>','image/svg+xml');
const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
let v=0,n=0,arr=[];
for(const c of png){if(c==='=')break;v=v<<6|a.indexOf(c);n+=6;if(n>=8){n-=8;arr.push(v>>>n&255)}}
const u=new Uint8Array(arr);

const raw=String.fromCharCode.apply(null,arr);
if(kind==='bmp'){
 const h=Array(54).fill(0);
 h[0]=66;h[1]=77;h[2]=54;h[3]=48;h[10]=54;h[14]=40;h[18]=64;h[22]=64;h[26]=1;h[28]=24;
 return send(String.fromCharCode.apply(null,h)+('\x10\x71\x18'.repeat(32)+'\x71\x10\x18'.repeat(32)).repeat(64),'image/bmp');
}
if(kind==='latin')return send(raw,'image/png; charset=iso-8859-1');
if(kind==='raw')return send(raw);
if(kind==='encoded')return $done({response:{status:200,headers,body:png,bodyEncoding:'base64',isBase64Encoded:true}});
if(kind==='field')return send(png,null,'bodyBase64');
if(kind==='data')return send('data:image/png;base64,'+png);
if(kind==='direct')return $done({status:200,headers,body:u});
return send(u);
})();