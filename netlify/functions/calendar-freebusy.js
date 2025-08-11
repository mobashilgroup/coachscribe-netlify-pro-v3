
const { withAuth } = require('./_refresh');
exports.handler = async (event) => {
  if(event.httpMethod !== 'POST') return { statusCode:405, body:'Method not allowed' };
  const access = (event.headers.authorization||'').replace(/^Bearer\s+/i,'');
  const refresh = event.headers['x-refresh-token'] || event.headers['X-Refresh-Token'] || '';
  const body = JSON.parse(event.body||'{}'); const start = body.start; const durationMin = body.durationMin || 60;
  if(!start) return { statusCode:400, body: JSON.stringify({ error:'Missing start' }) };
  const startISO = new Date(start).toISOString(); const endISO = new Date(new Date(start).getTime() + durationMin*60000).toISOString();
  try{
    const res = await withAuth((token)=> fetch('https://www.googleapis.com/calendar/v3/freeBusy', { method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}, body: JSON.stringify({ timeMin:startISO, timeMax:endISO, items:[{id:'primary'}] }) }), access, refresh);
    const j = await res.json();
    const busy = j.calendars && j.calendars.primary && j.calendars.primary.busy && j.calendars.primary.busy.length;
    return { statusCode:200, body: JSON.stringify({ free: !busy }) };
  } catch(e){ return { statusCode:500, body: JSON.stringify({ error:e.message }) }; }
};
