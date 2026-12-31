// Small helpers for getting visitors to the app.
// - iPhone/iPad: only the App Store badge; Android: only Google Play (site.css).
// - Android phones: a "Get Scaname" bar once the top badge scrolls away,
//   hidden again at the closing call to action; it can be closed.
//   Neither it nor the "Try before you buy" note shows over the hero or the
//   email form.
// - Reduced motion: the demo video doesn't autoplay.

// Calls back with whether the visitor has scrolled past el. The root reaches
// far below the screen, so an element still further down counts as not passed.
function watchPast(el, cb) {
  new IntersectionObserver(function (e) { cb(!e[e.length - 1].isIntersecting); }, { rootMargin: "0px 0px 100000px 0px" }).observe(el);
}

// Calls back when the email form (#bonus) comes on or goes off the screen.
function watchForm(cb) {
  var form = document.getElementById("bonus");
  if (form) new IntersectionObserver(function (e) { cb(e[e.length - 1].isIntersecting); }).observe(form);
}

(function () {
  var ua = navigator.userAgent || "";
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/i.test(ua);

  document.documentElement.classList.add(ios ? "is-ios" : android ? "is-android" : "is-computer");

  var video = document.querySelector("video.demo");
  if (video && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    video.removeAttribute("autoplay");
    video.pause();
    video.controls = true;
  }

  var bar = document.querySelector(".get-bar");
  if (!bar || !android || !("IntersectionObserver" in window)) return;
  var closed = false;
  try { closed = sessionStorage.getItem("scaname-bar-closed") === "1"; } catch (e) {}
  if (closed) return;
  var heroCta = document.querySelector(".hero .cta");
  var endCta = document.querySelector(".cta-band");
  var pastHero = false, endVisible = false, formVisible = false;
  var update = function () { bar.hidden = closed || !pastHero || endVisible || formVisible; };
  watchForm(function (v) { formVisible = v; update(); });
  watchPast(heroCta, function (past) { pastHero = past; update(); });
  if (endCta) new IntersectionObserver(function (e) { endVisible = e[0].isIntersecting; update(); }).observe(endCta);
  bar.querySelector(".get-bar-close").addEventListener("click", function () {
    closed = true;
    try { sessionStorage.setItem("scaname-bar-closed", "1"); } catch (e) {}
    update();
  });
})();

// Email list form (#bonus): joinEmailList on the Scaname backend. Sent as
// text/plain so the browser doesn't need a CORS preflight.
(function () {
  var form = document.getElementById("join-form");
  if (!form) return;
  var FN = "https://scaname.base44.app/api/apps/6a77508bc9065e174b34ba67/functions/joinEmailList";
  var msg = document.getElementById("join-msg");
  var btn = form.querySelector("button");
  var say = function (text, ok) { msg.textContent = text; msg.className = "join-msg " + (ok ? "ok" : "err"); };
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var email = (document.getElementById("join-email").value || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return say("Please enter a valid email address.", false);
    if (!document.getElementById("join-consent").checked) return say("Please tick the box so we can email you.", false);
    var q = new URLSearchParams(location.search);
    var utm = ["utm_source", "utm_medium", "utm_campaign"].map(function (k) { return q.get(k) || ""; }).join("/");
    btn.disabled = true;
    fetch(FN, { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({
      email: email, consent: true, consent_text: document.getElementById("join-consent-text").textContent,
      utm: utm === "//" ? "" : utm, company: form.elements.company.value
    }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.ok) throw new Error(res.j && res.j.error);
        say("You're on the list! Your 10 bonus scans are waiting: sign up in the app with this email and they're added automatically.", true);
        form.querySelector(".join-row").hidden = true;
        form.querySelector(".join-consent").hidden = true;
      })
      .catch(function (e) {
        btn.disabled = false;
        say(e && e.message === "busy" ? "Lots of sign-ups right now. Please try again in a few minutes." : "Something went wrong. Please try again.", false);
      });
  });
})();

// Where the visitor came from (utm_source etc. on the landing URL, e.g. a
// social post at ?utm_source=tiktok) is passed on to Google Play, so Play
// Console's acquisition report shows installs by that source instead of
// "website". Remembered for the visit, so it survives moving between pages.
// The button's own campaign (hero, pricing, ...) moves to utm_content.
(function () {
  var KEY = "scaname.utm";
  var clean = function (v) { return String(v || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40); };
  var q = new URLSearchParams(location.search);
  var from = { source: clean(q.get("utm_source")), medium: clean(q.get("utm_medium")), campaign: clean(q.get("utm_campaign")) };
  try {
    if (from.source) sessionStorage.setItem(KEY, JSON.stringify(from));
    else from = JSON.parse(sessionStorage.getItem(KEY) || "null") || from;
  } catch (e) {}
  if (!from.source) return;
  document.querySelectorAll('a[href*="play.google.com/store/apps/details"]').forEach(function (a) {
    try {
      var url = new URL(a.href);
      var ref = new URLSearchParams(url.searchParams.get("referrer") || "");
      var placement = ref.get("utm_campaign") || "";
      ref.set("utm_source", from.source);
      ref.set("utm_medium", from.medium || "web");
      ref.set("utm_campaign", from.campaign || "website");
      if (placement) ref.set("utm_content", placement);
      url.searchParams.set("referrer", ref.toString());
      a.href = url.toString();
    } catch (e) {}
  });
})();

// Try it: size the card playground's iframe to its content. It loads as the
// page scrolls to it, so a jump to something further down (Pricing) would
// miss when the page above it settles: go there again, unless the visitor has
// scrolled away. A touch while the page is still opening only counts as that
// when it moved more than a screen.
(function () {
  var f = document.getElementById("try-card");
  if (!f) return;
  var target = null, timer, touched = false, settled = false;
  var forget = function () { target = null; };
  var remember = function () {
    var el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    target = el && (f.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) ? el : null;
    clearTimeout(timer);
    timer = setTimeout(forget, 6000);
  };
  var goBack = function () {
    var off = target ? Math.abs(target.getBoundingClientRect().top) : 0;
    if (touched && off > window.innerHeight) return forget();
    if (off > 2) target.scrollIntoView({ behavior: "instant" });
  };
  remember();
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest('a[href*="#"]')) setTimeout(remember, 0);
  });
  ["wheel", "keydown"].forEach(function (n) { window.addEventListener(n, forget, { passive: true }); });
  window.addEventListener("touchmove", function () { if (settled) forget(); else touched = true; }, { passive: true });
  window.addEventListener("message", function (e) {
    if (e.source !== f.contentWindow || !e.data || e.data.type !== "scaname-try-height") return;
    var h = Math.max(400, Math.min(4000, Number(e.data.height) || 0));
    if (settled && f.offsetHeight === h) return;
    f.style.height = h + "px";
    // After the browser's own adjustment, so the two don't add up.
    setTimeout(goBack, 80);
    setTimeout(function () { goBack(); settled = true; touched = false; }, 400);
  });
})();

// "Try before you buy" notification: once the visitor scrolls past the
// hero, invite them to the card designer (#try). Hidden while #try is on
// screen, after they've seen it, or once closed (for this visit).
(function () {
  var toast = document.querySelector(".try-toast");
  var hero = document.querySelector(".hero");
  var tryEl = document.getElementById("try");
  if (!toast || !hero || !tryEl || !("IntersectionObserver" in window)) return;
  var KEY = "scaname-try-toast";
  var done = false;
  try { done = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
  if (done) return;
  var pastHero = false, tryVisible = false, formVisible = false;
  var finish = function () {
    done = true;
    try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
    toast.hidden = true;
  };
  var update = function () {
    if (done) return;
    if (tryVisible) return finish(); // they found it
    toast.hidden = !pastHero || formVisible;
  };
  watchForm(function (v) { formVisible = v; update(); });
  watchPast(hero, function (past) { pastHero = past; update(); });
  new IntersectionObserver(function (e) { tryVisible = e[0].isIntersecting; update(); }, { threshold: 0.25 }).observe(tryEl);
  toast.querySelector(".try-toast-close").addEventListener("click", finish);
  toast.querySelector(".try-toast-btn").addEventListener("click", finish);
})();
