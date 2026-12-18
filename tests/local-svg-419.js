(function(){
 function send(content){
   const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="900" height="900" viewBox="0 0 900 900">'+content+'</svg>';
   const headers={'Content-Type':'image/svg+xml','Cache-Control':'no-store','Content-Length':String(svg.length)};
   return $done({response:{status:200,headers,body:$request.method==='HEAD'?'':svg}});
 }
  try {
    const m = /^https:\/\/yabuli-sh-prod\.oss-cn-shanghai\.aliyuncs\.com\/yabuli\/image-generation\/prod\/final\/siri-llm\/([0-9a-f]{32})\.(png|jpg|webp)(?:\?.*)?$/.exec($request.url);
    if (!m) throw Error('path');
    
    const read = i => JSON.parse($persistentStore.read('SiriLLMImage_' + m[1] + (i ? '_' + i : '')));
    const head = read(0);
    const mime = 'image/' + (m[2] === 'jpg' ? 'jpeg' : m[2]);
    if (!head || head.mime !== mime || !Number.isInteger(head.parts) || head.parts < 1 || head.parts > 200) throw Error('metadata');
    const chunks = [head.b64];
    for (let i=1;i<head.parts;i++) chunks.push(read(i).b64);
    const b = chunks.join('');
    if (!b || (head.length != null && b.length !== head.length) || b.length%4 || /[^A-Za-z0-9+/=]/.test(b)) throw Error('chunks');
    console.log('[Local419] SVG '+mime+' '+b.length);
    return send('<rect width="900" height="900" fill="#00bbae"/><image x="9" y="9" width="882" height="882" preserveAspectRatio="xMidYMid meet" xlink:href="data:'+mime+';base64,'+b+'"/>');
  } catch (_) {
    console.log('[Local419] cache error');
    return send('<rect width="900" height="900" fill="#ff9900"/>');
  }
})();