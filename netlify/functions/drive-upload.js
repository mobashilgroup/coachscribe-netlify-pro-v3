
const { withAuth } = require('./_refresh');
exports.handler = async (event) => {
  if(event.httpMethod !== 'POST') return { statusCode:405, body:'Method not allowed' };
  const access = (event.headers.authorization||'').replace(/^Bearer\s+/i,'');
  const refresh = event.headers['x-refresh-token'] || event.headers['X-Refresh-Token'] || '';
  const name = (event.queryStringParameters||{}).name || ('File-'+Date.now());
  const mime = event.headers['x-file-mime'] || 'application/octet-stream';
  const body = Buffer.from(event.body||'', event.isBase64Encoded ? 'base64' : 'utf8');
  try{
    const res = await withAuth(async (token)=>{
      const q = encodeURIComponent("name = 'TheCoachScribe' and mimeType = 'application/vnd.google-apps.folder' and trashed = false");
      const list = await fetch('https://www.googleapis.com/drive/v3/files?q='+q, { headers:{Authorization:'Bearer '+token} }).then(r=>r.json());
      let folderId = list.files && list.files[0] ? list.files[0].id : null;
      if(!folderId){
        const meta = { name:'TheCoachScribe', mimeType:'application/vnd.google-apps.folder' };
        folderId = await fetch('https://www.googleapis.com/drive/v3/files', { method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}, body: JSON.stringify(meta) }).then(r=>r.json()).then(j=>j.id);
      }
      const boundary = 'b_'+Date.now();
      const meta = { name, parents:[folderId] };
      const mp = Buffer.concat([ Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`), Buffer.from(JSON.stringify(meta)), Buffer.from(`\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`), body, Buffer.from(`\r\n--${boundary}--`) ]);
      return fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'multipart/related; boundary='+boundary}, body: mp });
    }, access, refresh);
    const out = await res.json();
    return { statusCode: res.status, headers:{'Content-Type':'application/json'}, body: JSON.stringify(out) };
  } catch(e){ return { statusCode:500, body: JSON.stringify({ error:e.message }) }; }
};
