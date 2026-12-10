/* 케이투학원 영어 - 앱 설치용 서비스 워커
 * 화면 파일을 저장(캐시)해 두지 않습니다. 항상 서버의 최신 파일을 받으므로
 * 지금처럼 ?v= 값만 바꿔 올리면 앱에서도 바로 반영됩니다.
 * 인터넷이 끊겼을 때만 '연결을 확인해 주세요' 안내 화면을 보여 줍니다.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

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
    badge: 'icons/icon-192.png?v=2',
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

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || '';
  const scope = self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const win = list.find(c => c.url.indexOf(scope) === 0);
    if (win) {
      win.postMessage({ type: 'k2-push-open', go: go });
      return win.focus();
    }
    return self.clients.openWindow(scope + (go ? '?k2go=' + encodeURIComponent(go) : ''));
  }));
});
