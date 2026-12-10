/* 케이투학원 영어 - 앱 설치용 서비스 워커
 * 화면 파일을 저장(캐시)해 두지 않습니다. 항상 서버의 최신 파일을 받으므로
 * 지금처럼 ?v= 값만 바꿔 올리면 앱에서도 바로 반영됩니다.
 * 인터넷이 끊겼을 때만 '연결을 확인해 주세요' 안내 화면을 보여 줍니다.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// 이 파일의 버전. 휴대폰이 새 sw.js를 쓰고 있는지 알림 창(종 아이콘)의 회색 글씨에서 확인할 수 있습니다.
// sw.js를 고치면 이 값도 바꿔 주세요.
const SW_VER = '20261210b';
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'k2-sw-ver' && e.ports && e.ports[0]) e.ports[0].postMessage(SW_VER);
});

const OFFLINE_HTML = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>케이투학원 영어</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:sans-serif;background:#f3f4f6;color:#111827;text-align:center}
.b{padding:28px 24px;background:#fff;border-radius:16px;box-shadow:0 4px 16px rgba(0,0,0,.08);max-width:320px}
button{margin-top:16px;padding:10px 20px;border:0;border-radius:10px;background:#2b6cb0;color:#fff;font-size:15px;font-weight:700}</style></head>
<body><div class="b"><div style="font-size:40px">📶</div><h2>인터넷 연결을 확인해 주세요</h2>
<p style="color:#6b7280;font-size:14px">연결되면 다시 시도를 눌러 주세요.</p>
<button onclick="location.reload()">다시 시도</button></div></body></html>`;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.mode !== 'navigate') return;          // 화면 이동만 다룸 (서버 요청·이미지 등은 손대지 않음)
  // 첫 화면(index.html)은 브라우저가 기억해 둔 것 대신 항상 서버에 '바뀌었는지' 물어봅니다(no-cache).
  // 그래야 ?v= 를 올린 새 파일을 앱에서도 바로 받습니다. (바뀌지 않았으면 서버가 짧게 '그대로'라고만 답해 빠릅니다)
  const fresh = req.method === 'GET' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).catch(() => fetch(req)) : fetch(req);
  e.respondWith(fresh.catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});

/* ---------- 휴대폰 알림(푸시) ----------
 * 서버(Code.gs _pushFlush_)가 Firebase로 { data: { title, body, go, tag } }를 보냅니다.
 * 받으면 알림을 띄우고(아이폰은 매번 띄워야 알림 권한이 유지됨), 열려 있는 앱에는 '새로 고침' 신호를 보냅니다.
 * 알림을 누르면: 앱이 열려 있으면 그 창을 앞으로 가져와 해당 화면으로, 없으면 새로 열면서 ?k2go= 로 전달합니다.
 */
self.addEventListener('push', e => {
  let j = {};
  try { j = e.data ? e.data.json() : {}; } catch (err) { j = {}; }
  const d = j.data || (j.notification ? Object.assign({}, j.notification, j.data) : j) || {};
  const title = d.title || '케이투학원 영어';
  const opts = {
    body: d.body || '',
    icon: 'icons/icon-192.png?v=2',
    badge: 'icons/badge-k2.png?v=1',   // 상태바 작은 아이콘: 투명 바탕 K2 글자(안드로이드가 밝기에 맞춰 색을 칠함)
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { go: d.go || '' }
  };
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, opts),
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(list => list.forEach(c => c.postMessage({ type: 'k2-push', go: opts.data.go })))
  ]));
});

// 열린 창이 '설치된 앱' 창인지 물어봅니다(push.js가 답함). 답이 없으면 앱 창이 아닌 것으로 봅니다.
function askIsApp(client) {
  return new Promise(res => {
    let done = false;
    const finish = v => { if (!done) { done = true; res(v); } };
    const t = setTimeout(() => finish(false), 500);
    try {
      const ch = new MessageChannel();
      ch.port1.onmessage = ev => { clearTimeout(t); finish(!!(ev.data && ev.data.standalone)); };
      client.postMessage({ type: 'k2-ask-mode' }, [ch.port2]);
    } catch (err) { clearTimeout(t); finish(false); }
  });
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || '';
  const scope = self.registration.scope;
  const url = scope + (go ? '?k2go=' + encodeURIComponent(go) : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    const mine = list.filter(c => c.url.indexOf(scope) === 0);
    // 설치된 앱 창이 열려 있으면 그 창으로(크롬 탭보다 먼저)
    const flags = await Promise.all(mine.map(askIsApp));
    const app = mine.find((c, i) => flags[i]);
    if (app) {
      app.postMessage({ type: 'k2-push-open', go: go });
      return app.focus();
    }
    // 앱 창이 없으면 새로 엽니다. 휴대폰에 앱이 설치되어 있으면 보통 앱으로 열립니다.
    const win = await self.clients.openWindow(url);
    if (win) return win;
    // 새로 열 수 없을 때만 열려 있는 크롬 탭을 씁니다.
    if (mine[0]) { mine[0].postMessage({ type: 'k2-push-open', go: go }); return mine[0].focus(); }
  }));
});
