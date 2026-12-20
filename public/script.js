(function () {
  var script = document.currentScript;
  var site = script && script.getAttribute("data-website-id");
  if (!site) return;
  var endpoint = new URL("/api/events", script.src).href;
  var IDLE = 30 * 60 * 1000;

  function id() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }
  // Storage can be blocked; pageviews still count, visitors and sessions do not.
  function visitor() {
    try {
      var v = localStorage.getItem("discern_v");
      if (!v) localStorage.setItem("discern_v", (v = id()));
      return v;
    } catch (e) {}
  }
  // Different utm tags start a new session, so the campaign gets credit.
  function session(source) {
    try {
      var s = (sessionStorage.getItem("discern_s") || "").split("|");
      var src = source ? encodeURIComponent(source) : "";
      var v = s[0] && Date.now() - s[1] < IDLE && (!src || src === s[2]) ? s[0] : id();
      sessionStorage.setItem("discern_s", v + "|" + Date.now() + "|" + (src || (v === s[0] ? s[2] || "" : "")));
      return v;
    } catch (e) {}
  }
  function send(data) {
    data.site = site;
    data.visitor = visitor();
    if (data.type === "heartbeat") {
      if (!data.visitor) return;
    } else {
      data.session = session([data.source, data.medium, data.campaign].join(" ").trim());
    }
    var body = JSON.stringify(data);
    // text/plain keeps this a simple request: no CORS preflight.
    if (!(navigator.sendBeacon && navigator.sendBeacon(endpoint, body))) {
      fetch(endpoint, { method: "POST", body: body, keepalive: true, mode: "no-cors" }).catch(function () {});
    }
  }

  var path;
  var since = 0;
  window.discern = function (name) {
    if (typeof name !== "string") return;
    name = name.trim();
    if (name && name.length <= 100) send({ type: "event", path: location.pathname, name: name });
  };
  document.addEventListener("click", function (e) {
    var element = e.target instanceof Element && e.target.closest("[data-discern-event]");
    if (element) window.discern(element.getAttribute("data-discern-event"));
  }, true);

  function heartbeat() {
    if (document.visibilityState === "visible") send({ type: "heartbeat", path: location.pathname });
  }

  function flush() {
    var ms = since ? Date.now() - since : 0;
    since = 0;
    if (ms >= 1000) send({ type: "engagement", path: path, ms: ms });
  }
  function view() {
    if (location.pathname === path) return;
    flush();
    path = location.pathname;
    var q = new URLSearchParams(location.search);
    var referrer;
    try {
      var host = new URL(document.referrer).hostname;
      if (host !== location.hostname) referrer = host;
    } catch (e) {}
    send({
      type: "pageview",
      path: path,
      referrer: referrer,
      source: q.get("utm_source") || undefined,
      medium: q.get("utm_medium") || undefined,
      campaign: q.get("utm_campaign") || undefined,
    });
    if (document.visibilityState === "visible") since = Date.now();
  }

  ["pushState", "replaceState"].forEach(function (name) {
    var original = history[name];
    history[name] = function () {
      var result = original.apply(this, arguments);
      view();
      return result;
    };
  });
  addEventListener("popstate", view);
  addEventListener("pagehide", flush);
  addEventListener("pageshow", function (e) {
    if (e.persisted && !since && document.visibilityState === "visible") {
      since = Date.now();
      heartbeat();
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
    else if (!since) {
      since = Date.now();
      heartbeat();
    }
  });
  view();
  setInterval(heartbeat, 120000);
})();
