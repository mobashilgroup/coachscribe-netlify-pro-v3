
exports.handler = async (event) => {
  const code = (event.queryStringParameters||{}).code;
  if(!code) return { statusCode:400, body:'Missing code' };
  const params = new URLSearchParams();
  params.set('code', code);
  params.set('client_id', process.env.GOOGLE_CLIENT_ID);
  params.set('client_secret', process.env.GOOGLE_CLIENT_SECRET);
  params.set('redirect_uri', process.env.GOOGLE_REDIRECT_URI);
  params.set('grant_type', 'authorization_code');
  const r = await fetch('https://oauth2.googleapis.com/token', { method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body: params.toString() });
  const tokens = await r.json();
  let email = null; try { const p=(tokens.id_token||'').split('.'); if(p[1]) email = JSON.parse(Buffer.from(p[1],'base64').toString('utf8')).email || null; } catch(e){}
  const allowed = (process.env.ALLOWED_EMAILS||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(allowed.length && email && !allowed.includes(email)) return { statusCode:403, body:'Email not allowed for tests' };
  const page = `<!DOCTYPE html><html><body><script>
    const tokens = ${'${JSON.stringify(tokens)}'}; const email = ${'${JSON.stringify(email)}'};
    if (window.opener) { window.opener.postMessage({ type: 'coachscribe_google_tokens', tokens, email }, '*'); window.close(); }
    else { document.write('Done, you can close this window'); }
  </script></body></html>`;
  return { statusCode:200, headers:{'Content-Type':'text/html'}, body: page };
};
