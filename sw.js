/* 百舌鳥FC：コーチへの通知を受け取って出すだけの係。ページの控え（キャッシュ）は持たないので、表示の更新には影響しない */
"use strict";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
const HOME = new URL("./", self.location.href).href;
// 開く先は、このアプリの中だけ
function inApp(u) { try { const x = new URL(u, HOME); return x.href.startsWith(HOME) ? x.href : HOME; } catch (e) { return HOME; } }
self.addEventListener("push", e => {
  let n = {};
  try { n = (e.data.json() || {}).notification || {}; } catch (err) {}
  e.waitUntil(self.registration.showNotification(String(n.title || "百舌鳥FC"), {
    body: String(n.body || "お知らせがあります"), lang: "ja", icon: "icon-192.png", tag: n.tag || undefined, data: { url: inApp(n.navigate || HOME) }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = inApp((e.notification.data || {}).url || HOME), tab = new URL(url).searchParams.get("tab") || "";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async l => {
    const c = l.find(x => x.url.startsWith(HOME) && !/admin\.html/.test(x.url) && !/[?&]f=/.test(x.url));
    if (c) { try { await c.focus(); c.postMessage({ mozuTab: tab }); return; } catch (err) {} }
    return self.clients.openWindow(url);
  }));
});
