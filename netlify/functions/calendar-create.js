
const { withAuth } = require('./_refresh');
exports.handler = async (event) => {
  if(event.httpMethod !== 'POST') return { statusCode:405, body:'Method not allowed' };
  const access = (event.headers.authorization||'').replace(/^Bearer\s+/i,'');
  const refresh = event.headers['x-refresh-token'] || event.headers['X-Refresh-Token'] || '';
  const body = JSON.parse(event.body||'{}'); const start = body.start; const durationMin = body.durationMin || 60; const summary = body.summary || 'Session'; const description = body.description || '';
  if(!start) return { statusCode:400, body: JSON.stringify({ error:'Missing start' }) };
  const startISO = new Date(start).toISOString(); const endISO = new Date(new Date(start).getTime() + durationMin*60000).toISOString();
  try{
    const res = await withAuth((token)=> fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', { method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}, body: JSON.stringify({ summary, description, start:{dateTime:startISO}, end:{dateTime:endISO} }) }), access, refresh);
    const j = await res.json();
    return { statusCode: res.status, body: JSON.stringify(j) };
  } catch(e){ return { statusCode:500, body: JSON.stringify({ error:e.message }) }; }
};
