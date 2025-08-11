
exports.handler = async (event) => {
  if(event.httpMethod !== 'POST') return { statusCode:405, body:'Method not allowed' };
  const key = process.env.OPENAI_API_KEY;
  if(!key) return { statusCode:500, body: JSON.stringify({ error:'Missing OPENAI_API_KEY' }) };
  const body = JSON.parse(event.body||'{}'); const text = body.text || ''; const lang = body.language || 'en';
  const sys = `You are a senior life-coaching assistant. Return two blocks ONLY: 
  1) Executive Summary (5–8 bullet points, concise, coach tone)
  2) Tasks (bullet list, actionable, 3–8 items, client-friendly). Language: ${lang}.`;
  const payload = { model:'gpt-4o-mini', messages:[{role:'system', content:sys},{role:'user', content:text}], temperature:0.4 };
  try{
    const r = await fetch('https://api.openai.com/v1/chat/completions', { method:'POST', headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    const j = await r.json(); if(!r.ok) return { statusCode:r.status, body: JSON.stringify(j) };
    const summary = j.choices?.[0]?.message?.content || '';
    return { statusCode:200, body: JSON.stringify({ summary }) };
  } catch(e){ return { statusCode:500, body: JSON.stringify({ error:e.message }) }; }
};
