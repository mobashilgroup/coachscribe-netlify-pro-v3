
exports.handler = async (event) => {
  if(event.httpMethod !== 'POST') return { statusCode:405, body:'Method not allowed' };
  const key = process.env.ASSEMBLYAI_API_KEY;
  if(!key) return { statusCode:500, body: JSON.stringify({ error:'Missing ASSEMBLYAI_API_KEY' }) };
  const buf = Buffer.from(event.body||'', event.isBase64Encoded ? 'base64' : 'utf8');
  try{
    const up = await fetch('https://api.assemblyai.com/v2/upload', { method:'POST', headers:{Authorization:key,'Transfer-Encoding':'chunked'}, body: buf }).then(r=>r.json());
    const audio_url = up.upload_url || up.url;
    const ts = await fetch('https://api.assemblyai.com/v2/transcript', { method:'POST', headers:{Authorization:key,'Content-Type':'application/json'}, body: JSON.stringify({ audio_url, language_detection:true }) }).then(r=>r.json());
    const id = ts.id;
    let tries=0; while(tries<30){ await new Promise(r=>setTimeout(r,3000)); const st = await fetch('https://api.assemblyai.com/v2/transcript/'+id, { headers:{Authorization:key} }).then(r=>r.json()); if(st.status==='completed') return { statusCode:200, body: JSON.stringify({ text: st.text }) }; if(st.status==='error') return { statusCode:500, body: JSON.stringify({ error: st.error }) }; tries++; }
    return { statusCode:504, body: JSON.stringify({ error:'Timeout waiting transcription' }) };
  } catch(e){ return { statusCode:500, body: JSON.stringify({ error:e.message }) }; }
};
