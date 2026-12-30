/* 百舌鳥FC：通知の登録（受け口ページ側）。コーチ画面（埋め込みの中）から合図を受けて、案内の窓を出す。
   許可を求めるのは、この窓のボタンを本人が押したときだけ。登録の中身はコーチ画面へ渡し、そこから運営のデータに入る */
"use strict";
window.mozuPush = (function () {
  const ua = navigator.userAgent, iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const alone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const can = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let src = null, org = "", fresh = false, key = "", token = "", tab = "", box = null;
  const say = m => { if (src) src.postMessage(Object.assign({ mozuPush: 1 }, m), org); };
  const reg = () => navigator.serviceWorker.getRegistration("./");
  async function current() { if (!can) return null; try { const r = await reg(); return r ? await r.pushManager.getSubscription() : null; } catch (e) { return null; } }
  async function state() {
    const s = await current(), on = !!s && Notification.permission === "granted";
    say({ type: "state", on, sub: on ? s.toJSON() : null, tab }); tab = "";
  }
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  function close() { if (box) { box.remove(); box = null; } }
  function sheet(title, html, btn, fn) {
    close(); box = document.createElement("div"); box.id = "pushbox";
    box.innerHTML = '<div class="pb" role="dialog" aria-modal="true" aria-labelledby="pbt"><b id="pbt"></b><div class="pt"></div><p class="pe" role="alert"></p><button class="pg" type="button"></button><button class="pc" type="button">閉じる</button></div>';
    box.querySelector("b").textContent = title; box.querySelector(".pt").innerHTML = html;
    const g = box.querySelector(".pg"); if (btn) { g.textContent = btn; g.onclick = () => fn(g); } else g.remove();
    box.querySelector(".pc").onclick = close; box.onclick = e => { if (e.target === box) close(); };
    document.body.appendChild(box); (btn ? g : box.querySelector(".pc")).focus();
  }
  const err = m => { const p = box && box.querySelector(".pe"); if (p) p.textContent = m; };
  async function turnOn(g) {
    g.disabled = true; g.textContent = "登録しています…"; err("");
    try {
      const ok = await Notification.requestPermission(); // 押した直後に呼ぶ（間に通信をはさむと iPhone で出ない）
      if (ok !== "granted") return open();
      await navigator.serviceWorker.register("sw.js", { scope: "./" });
      const r = await navigator.serviceWorker.ready;
      let s = await r.pushManager.getSubscription();
      if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
      say({ type: "sub", sub: s.toJSON() }); // コーチ画面が保存し、saved か fail を返す
    } catch (e) { g.disabled = false; g.textContent = "もう一度ためす"; err("登録できませんでした。電波の良いところで、もう一度押してください。"); }
  }
  async function turnOff(g) {
    g.disabled = true; const s = await current();
    if (s) { say({ type: "off", endpoint: s.endpoint }); try { await s.unsubscribe(); } catch (e) {} }
    close(); state();
  }
  async function open() {
    if (/\bLine\//i.test(ua)) return sheet("Safari や Chrome で開いてください", "<p>LINEの中の画面では、通知を受け取れません。下のボタンで、いつものブラウザで開き直してください。</p>", "ブラウザで開く",
      () => { location.href = location.pathname + "?k=" + encodeURIComponent(token) + "&openExternalBrowser=1"; });
    if (iOS && !alone) return sheet("ホーム画面に追加してください", "<p>iPhoneは、ホーム画面のアイコンから開いたときだけ通知を受け取れます。</p><ol><li>Safariで、画面の<b>共有ボタン</b>（四角から上向きの矢印）を押す</li><li><b>「ホーム画面に追加」</b>を選んで「追加」</li><li>ホーム画面にできた<b>百舌鳥FCのアイコン</b>から開く</li><li>もう一度「通知を受け取る」を押す</li></ol>");
    if (!can) return sheet("この端末では使えません", iOS ? "<p>iPhoneの設定の「一般」→「ソフトウェアアップデート」で、iOS を16.4以上にすると使えます。</p>" : "<p>Chrome で開き直してみてください。</p>");
    if (Notification.permission === "denied") return sheet("通知が止められています", iOS ? "<p>iPhoneの「設定」→「通知」→「百舌鳥FC」で「通知を許可」をオンにして、アプリを開き直してください。</p>" : "<p>ブラウザの「サイトの設定」→「通知」で、このページを「許可」にして、開き直してください。</p>");
    const s = await current();
    if (s && !fresh && Notification.permission === "granted") return sheet("通知はオンです", "<p>運営からのお知らせが、この端末に届きます。</p>", "この端末の通知を止める", turnOff);
    sheet("通知を受け取る", "<p>来月の予定表ができたときなど、運営からのお知らせがこの端末に届きます。次の画面で<b>「許可」</b>を押してください。</p>", "通知をオンにする", turnOn);
  }
  if (can) navigator.serviceWorker.addEventListener("message", e => { if (e.data && /^(mine|sched)$/.test(e.data.mozuTab || "")) say({ type: "tab", tab: e.data.mozuTab }); });
  return {
    start(k, t) { token = k; tab = /^(mine|sched)$/.test(t || "") ? t : ""; },
    // 中の画面からの合図。送り主の確かめは index.html で済ませてから呼ぶ
    on(e) {
      if (!token || !/^https:/.test(e.origin)) return;
      const d = e.data; src = e.source; org = e.origin;
      if (d.type === "hello") state();
      if (d.type === "open" && /^[\w-]{80,100}$/.test(d.key || "")) { key = d.key; fresh = d.fresh === true; open(); } // fresh＝この端末はオンだが、このコーチの分は未登録
      if (d.type === "saved") { try { localStorage.setItem("mozu-push-k", token); } catch (x) {} sheet("通知をオンにしました", "<p>運営からのお知らせが、この端末に届きます。</p>"); state(); }
      if (d.type === "fail") { const g = box && box.querySelector(".pg"); if (g) { g.disabled = false; g.textContent = "もう一度ためす"; } err("登録を保存できませんでした。もう一度押してください。"); }
    }
  };
})();
