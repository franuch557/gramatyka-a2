// Connection to the database. The publishable key may be public: access is guarded by the rules in tools/database.sql.
window.Api = (() => {
  const URL = 'https://ovbqtprmhjfdksdqqecv.supabase.co', KEY = 'sb_publishable_HvXUwg3a3PsE6m3iZ2HJ_A_C14SU9d6';
  // Throws { offline: true } without a connection and { status, message } when the server refuses.
  async function call(path, { method = 'POST', body, token, headers, keepalive } = {}) {
    let r;
    try {
      r = await fetch(URL + path, { method, keepalive, headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers }, body: body && JSON.stringify(body) });
    } catch (e) { throw { offline: true }; }
    const text = await r.text();
    let data = null; try { data = text ? JSON.parse(text) : null; } catch (e) { /* not JSON */ }
    if (!r.ok) throw { status: r.status, message: (data && (data.error_code || data.error || data.message)) || '' };
    return data;
  }
  return { call, rpc: (name, body, opts) => call(`/rest/v1/rpc/${name}`, { body, ...opts }) };
})();
