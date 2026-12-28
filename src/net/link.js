// The page's side of a shared world (see sim/together.js): a stream of ticks in, commands out.
const KEY = 'vinyarda/seat';
function seatKey() {   // whoever has it is that settler, so it stays in this browser
  let key = null;
  try { key = localStorage.getItem(KEY); } catch { /* private window */ }
  if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(KEY, key); } catch { /* it lasts as long as the page */ }
  }
  return key;
}
const post = (path, body, signal) => fetch(`together/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal });

/** onWorld({ id, text }) comes first, and again after a break; onLost(why) when there is one. Resolves once in, or fails with a reason. */
export function meet({ name, onWorld, onLost }) {
  const key = seatKey(), link = { ticks: [], send, again };
  let stop = null, wait = 1000, out = Promise.resolve();
  function send(name, args) { out = out.then(() => post('act', { key, name, args })).then((r) => { if (!r.ok) again(); }, again); }   // one after the other, as they were given
  function again() { stop?.abort(); }
  async function listen(first) {
    const me = stop = new AbortController();
    const r = await post('join', { key, name }, me.signal);
    if (!r.ok || !r.body) throw Object.assign(new Error(r.status === 409 ? await r.text() : 'There is no shared world here.'), { final: r.status === 409 });
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const lines = (rest + value).split('\n'); rest = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const m = JSON.parse(line);
        if (m.k === 'world') { link.ticks.length = 0; wait = 1000; onWorld(m); first(link); } else if (m.k === 'tick') link.ticks.push(m); else if (m.k === 'bye') { link.over = true; onLost(m.why, true); me.abort(); return; }
      }
      if (link.ticks.length > 9000) return;   // a page that slept for long gets the world anew
    }
  }
  return new Promise((yes, no) => {
    let inside = false;
    (async () => {
      while (!link.over) {
        try { await listen((l) => { inside = true; yes(l); }); } catch (e) { if (!inside) return no(e); if (e.final) { link.over = true; return onLost(e.message, true); } }
        if (link.over) return;
        if (!inside) return no(new Error('There is no shared world here.'));
        onLost('The connection broke. Trying again.');
        await new Promise((r) => { setTimeout(r, wait); }); wait = Math.min(15000, wait * 1.7);
      }
    })();
  });
}
