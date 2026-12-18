// Local preview only. Preserve cached source and avoid non-ASCII bytes in UTF-8 bridge.
(function(){
let sent=false;
function reply(body,label){
 if(sent)return;
 sent=true;
 console.log('[BMP423] '+label+' '+body.length);
 $done({response:{status:200,headers:{'Cache-Control':'no-store','Content-Type':'image/bmp','Content-Length':String(body.length),'X-Preview':label},body:$request.method==='HEAD'?'':body}});
}
function header(w,h,bits){
 const a=Array(54).fill(0);
 function put(i,v){for(let j=0;j<4;j++){a[i+j]=v&255;v>>>=8}}
 a[0]=66;a[1]=77;put(2,54+w*h*bits/8);put(10,54);put(14,40);put(18,w);put(22,h);a[26]=1;a[28]=bits;
 if(a.some(x=>x>127))throw Error('header');
 return String.fromCharCode.apply(null,a);
}
function fallback(label){
 const row='\x10\x71\x18'.repeat(32)+'\x71\x10\x18'.repeat(32);
 reply(header(64,64,24)+row.repeat(64),label);
}
function preview(img){
 const ratio=img.naturalWidth/img.naturalHeight;
 // Even widths keep rows aligned. Reject dimensions with non-ASCII header bytes.
 let w=512,h=512,best=Infinity;
 for(let a=128;a<=1024;a+=2){
  if(a&128)continue;
  const ideal=a/ratio;
  for(let b=Math.max(64,Math.floor(ideal)-5);b<=Math.min(1024,ideal+5);b++){
   if(a*b>589824||((b|(54+2*a*b))&0x808080))continue;
   const score=40*Math.abs(Math.log(a/b/ratio))-Math.log(a*b);
   if(score<best){w=a;h=b;best=score}
  }
 }
 const matrix=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
 const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
 const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
 ctx.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);
 const data=ctx.getImageData(0,0,w,h).data;
 const rows=[header(w,h,16)],row=new Uint8Array(w*2);
 for(let y=h-1;y>=0;y--){
  for(let x=0;x<w;x++){
   const i=(y*w+x)*4;
   // Neutral highlights and ordered dithering over legal green levels.
   const t=(matrix[(y&3)*4+(x&3)]+0.5)/16;
   const v=data[i+1]*27/255;
   const lo=(Math.floor(v)&4)?(Math.floor(v)&24)+3:Math.floor(v);
   const hi=lo%8===3?lo+5:lo+1;
   const g=v-lo>t*(hi-lo)?hi:lo;
   const r=Math.floor(data[i]*27/255+1-t);
   const blue=Math.floor(data[i+2]*27/255+1-t);
   row[2*x]=blue|((g&3)<<5);
   row[2*x+1]=(r<<2)|(g>>3);
  }
  rows.push(String.fromCharCode.apply(null,row));
 }
 return rows.join('');
}
try{

    const m = /^https:\/\/yabuli-sh-prod\.oss-cn-shanghai\.aliyuncs\.com\/yabuli\/image-generation\/prod\/final\/siri-llm\/([0-9a-f]{32})\.(png|jpg|webp)(?:\?.*)?$/.exec($request.url);
    if(!m)throw Error('path');
    const read = i => JSON.parse($persistentStore.read('SiriLLMImage_' + m[1] + (i ? '_' + i : '')));
    const head = read(0);
    const mime = 'image/' + (m[2] === 'jpg' ? 'jpeg' : m[2]);
    if (!head || head.mime !== mime || !Number.isInteger(head.parts) || head.parts < 1 || head.parts > 200) throw Error('metadata');
    const chunks = [head.b64];
    for (let i=1;i<head.parts;i++) chunks.push(read(i).b64);
    const b = chunks.join('');
    if (!b || b.length !== head.length || b.length%4 || /[^A-Za-z0-9+/=]/.test(b)) throw Error('chunks');

 if(typeof Image==='undefined'||typeof document==='undefined')return fallback('no-dom');
 const img=new Image();
 img.onload=()=>{try{reply(preview(img),'rgb555')}catch(e){fallback('canvas')}};
 img.onerror=()=>fallback('decode');
 if(typeof setTimeout==='function')setTimeout(()=>{if(!sent)fallback('timeout')},6000);
 img.src='data:'+mime+';base64,'+b;
}catch(e){fallback('cache-or-runtime')}
})();