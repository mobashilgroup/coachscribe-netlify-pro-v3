
async function withAuth(fetcher, accessToken, refreshToken){
  let res = await fetcher(accessToken);
  if(res.status === 401 && refreshToken){
    const p = new URLSearchParams();
    p.set('client_id', process.env.GOOGLE_CLIENT_ID);
    p.set('client_secret', process.env.GOOGLE_CLIENT_SECRET);
    p.set('grant_type', 'refresh_token');
    p.set('refresh_token', refreshToken);
    const rr = await fetch('https://oauth2.googleapis.com/token', { method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body: p.toString() });
    const t = await rr.json();
    if(t.access_token){ res = await fetcher(t.access_token); }
  }
  return res;
}
module.exports = { withAuth };
