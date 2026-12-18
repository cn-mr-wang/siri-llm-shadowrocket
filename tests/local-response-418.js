// Local image experiment. Only handle this module's generated image paths.
(function () {
  try {
    const m = /^https:\/\/yabuli-sh-prod\.oss-cn-shanghai\.aliyuncs\.com\/yabuli\/image-generation\/prod\/final\/siri-llm\/([0-9a-f]{32})\.(png|jpg|webp)(?:\?.*)?$/.exec($request.url);
    if (!m || $request.method === 'HEAD') return $done({});
    console.log('[Local418] response hook');
    const read = i => JSON.parse($persistentStore.read('SiriLLMImage_' + m[1] + (i ? '_' + i : '')));
    const head = read(0);
    const mime = 'image/' + (m[2] === 'jpg' ? 'jpeg' : m[2]);
    if (!head || head.mime !== mime || !Number.isInteger(head.parts) || head.parts < 1 || head.parts > 200) throw Error('metadata');
    const chunks = [head.b64];
    for (let i=1;i<head.parts;i++) chunks.push(read(i).b64);
    const b = chunks.join('');
    if (!b || b.length !== head.length || b.length%4 || /[^A-Za-z0-9+/=]/.test(b)) throw Error('chunks');
    const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const bytes=new Uint8Array(b.length/4*3-(b.endsWith('==')?2:b.endsWith('=')?1:0));
    let acc=0,bits=0,j=0;
    for(let i=0;i<b.length && b[i]!=='=';i++){
      acc=(acc<<6)|alphabet.indexOf(b[i]);
      bits+=6;
      if(bits>=8){bits-=8;bytes[j++]=acc>>>bits;}
    }
    if(j!==bytes.length) throw Error('length');
    console.log('[Local418] submit '+mime+' '+j);
    return $done({headers:{'Content-Type':mime,'Cache-Control':'no-store','Content-Length':String(j)},body:bytes});
  } catch (_) {
    console.log('[Local418] fallback');
    return $done({});
  }
})();