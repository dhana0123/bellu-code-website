// Runs the bellu-code-next web app on the landing page with static data. Loaded before the app bundle.
//
// Query options of /app/index.html:
//   page=<path>        app route to open, e.g. security/scanners or session/<id>
//   theme=dark|light   colour scheme
//   nav=0              start with the side navigation collapsed
//   click=<selector>   once the page has rendered, click the first element that matches (opens a dock tab)
//   clickText=<text>   with click: only an element whose text is exactly this
//
// GET /api/... calls are answered from ./fixtures (recorded by scripts/record-app-fixtures.mjs and cleaned by
// scripts/curate-app-fixtures.mjs). Findings filters are applied here, the event streams stay open and silent,
// and writes succeed without doing anything.
//
// The landing page talks to the frame with postMessage:
//   { type: "bellu:theme", dark: boolean }   switch the colour scheme
//   { type: "bellu:navigate", path: string, click?: { selector, text } }
//                                            open another app route without reloading, then click
(function () {
  var params = new URLSearchParams(location.search);
  var page = params.get("page");
  var theme = params.get("theme");
  var navCollapsed = params.get("nav") === "0";

  // Per-frame settings. Every frame shares one localStorage, so the values are answered here instead of stored.
  var OVERRIDES = {
    "bellu.nav.collapsed": navCollapsed ? "1" : "0",
    "bellu.nav.security-open": "1",
  };
  if (theme === "dark" || theme === "light") OVERRIDES["bellucode-color-scheme"] = theme;
  var getItem = Storage.prototype.getItem;
  var setItem = Storage.prototype.setItem;
  Storage.prototype.getItem = function (key) {
    if (this === window.localStorage && Object.prototype.hasOwnProperty.call(OVERRIDES, key)) return OVERRIDES[key];
    return getItem.call(this, key);
  };
  Storage.prototype.setItem = function (key, value) {
    if (this === window.localStorage && Object.prototype.hasOwnProperty.call(OVERRIDES, key)) {
      OVERRIDES[key] = String(value);
      return;
    }
    return setItem.call(this, key, value);
  };

  // The app's router reads the real path; move to the requested page before it starts.
  if (page) history.replaceState(null, "", "/" + page.replace(/^\/+/, ""));

  var fixtureName = function (path, search) {
    return (
      path.replace(/^\/api\//, "").replace(/[^a-zA-Z0-9]+/g, "_") +
      (search ? "__" + search.replace(/[^a-zA-Z0-9]+/g, "_") : "")
    ).slice(0, 180) + ".json";
  };
  var json = function (body, status) {
    return new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status: status || 200,
      headers: { "content-type": "application/json" },
    });
  };
  var silentStream = function () {
    return new Response(new ReadableStream({ start: function () {} }), {
      status: 200,
      headers: { "content-type": "text/event-stream" },
    });
  };
  var realFetch = window.fetch.bind(window);

  // A recorded scan event stream (SSE text). A running scan's stream stays open after its frames.
  var scanStream = function (url) {
    return realFetch("/app/fixtures/" + fixtureName(url.pathname, "")).then(
      function (res) {
        if (!res.ok) return silentStream();
        return res.json().then(function (rec) {
          var bytes = new TextEncoder().encode(rec.body);
          return new Response(
            new ReadableStream({
              start: function (controller) {
                controller.enqueue(bytes);
                if (!rec.open) controller.close();
              },
            }),
            { status: 200, headers: { "content-type": "text/event-stream" } },
          );
        });
      },
      function () { return silentStream(); },
    );
  };
  var loadFixture = function (name) {
    return realFetch("/app/fixtures/" + name).then(function (res) {
      if (!res.ok) return null;
      return res.json();
    });
  };

  // Every findings query is answered from the one recorded list, filtered like the server would.
  var FINDINGS = "experimental_findings__limit_500_sort_last_seen.json";
  var findings = function (url) {
    return loadFixture(FINDINGS).then(function (rec) {
      if (!rec) return json({ items: [] });
      var data = JSON.parse(rec.body);
      var q = url.searchParams;
      var keep = function (key, field) {
        var want = q.getAll(key);
        if (want.length) data.items = data.items.filter(function (f) { return want.indexOf(f[field]) !== -1; });
      };
      keep("severity", "severity");
      keep("status", "status");
      keep("type", "type");
      keep("category", "category");
      keep("source", "source");
      keep("asset", "assetId");
      return json(data);
    });
  };

  // Session timestamps are moved so the newest one is a few seconds ago, which keeps "Running 6s" and
  // "2m ago" labels current. One offset per page load, taken from the curated session's messages.
  var SHIFT_FIXTURE = /^session_/;
  var shiftBy;
  var newest = function (value) {
    var max = 0;
    (function walk(node) {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === "object") {
        Object.keys(node).forEach(function (key) {
          var v = node[key];
          if (/^time_/.test(key) && typeof v === "number" && v > max) max = v;
          else walk(v);
        });
      }
    })(value);
    return max;
  };
  var shift = function (value, by) {
    (function walk(node) {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === "object") {
        Object.keys(node).forEach(function (key) {
          var v = node[key];
          if (/^time_/.test(key) && typeof v === "number" && v > 0) node[key] = v + by;
          else walk(v);
        });
      }
    })(value);
    return value;
  };
  var withFreshTimes = function (name, rec) {
    if (!SHIFT_FIXTURE.test(name) || rec.status !== 200) return Promise.resolve(rec.body);
    var ready = shiftBy !== undefined
      ? Promise.resolve()
      : loadFixture("session_ses_01MA9EFNPFZGV2DHQFZGDP59Z1_message.json").then(function (messages) {
          var latest = messages ? newest(JSON.parse(messages.body)) : 0;
          shiftBy = latest ? Date.now() - 6000 - latest : 0;
        });
    return ready.then(function () {
      return JSON.stringify(shift(JSON.parse(rec.body), shiftBy));
    });
  };

  // One finding's details: the recorded response when there is one, else the list entry with its first event.
  var findingDetail = function (id) {
    return loadFixture(fixtureName("/api/experimental/findings/" + id, "")).then(function (rec) {
      if (rec) return json(rec.body, rec.status);
      return loadFixture(FINDINGS).then(function (list) {
        var item = list && JSON.parse(list.body).items.find(function (f) { return f.id === id; });
        if (!item) return json({ error: "not_found" }, 404);
        var events = [{ seq: 1, at: item.firstSeen, actor: item.source || item.type, newStatus: item.status }];
        return json(Object.assign({}, item, { events: events }));
      });
    });
  };

  window.fetch = function (input, init) {
    var url = new URL(typeof input === "string" || input instanceof URL ? String(input) : input.url, location.href);
    if (!url.pathname.startsWith("/api/")) return realFetch(input, init);
    var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (url.pathname === "/api/event") return Promise.resolve(silentStream());
    if (/\/events$/.test(url.pathname)) return scanStream(url);
    if (method !== "GET") return Promise.resolve(json("{}"));
    if (url.pathname === "/api/experimental/findings") return findings(url);
    var detail = url.pathname.match(/^\/api\/experimental\/findings\/([^/]+)$/);
    if (detail) return findingDetail(detail[1]);
    var name = fixtureName(url.pathname, url.search.slice(1));
    return loadFixture(name).then(
      function (rec) {
        if (rec) return withFreshTimes(name, rec).then(function (body) { return json(body, rec.status); });
        // A query the recorder never saw: fall back to the same path without its query.
        if (url.search) {
          return loadFixture(fixtureName(url.pathname, "")).then(function (plain) {
            return plain ? json(plain.body, plain.status) : json({ error: "not_found" }, 404);
          });
        }
        return json({ error: "not_found" }, 404);
      },
      function () { return json({ error: "not_found" }, 404); },
    );
  };

  // Keeps an EventSource from reconnecting to a server that is not there.
  window.EventSource = function () {
    this.readyState = 1;
    this.close = function () { this.readyState = 2; };
    this.addEventListener = this.removeEventListener = function () {};
  };

  // Clicks the first element matching `spec` once it is on screen (tries for a few seconds).
  var clickWhenReady = function (spec) {
    if (!spec || !spec.selector) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries += 1;
      var nodes = Array.prototype.slice.call(document.querySelectorAll(spec.selector));
      var node = nodes.find(function (n) { return !spec.text || n.textContent.trim() === spec.text; });
      if (node) {
        clearInterval(timer);
        node.click();
      } else if (tries > 40) {
        clearInterval(timer);
      }
    }, 200);
  };
  if (params.get("click")) clickWhenReady({ selector: params.get("click"), text: params.get("clickText") || "" });

  var setTheme = function (dark) {
    OVERRIDES["bellucode-color-scheme"] = dark ? "dark" : "light";
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  };

  window.addEventListener("message", function (event) {
    if (event.origin !== location.origin || !event.data) return;
    if (event.data.type === "bellu:theme") setTheme(!!event.data.dark);
    if (event.data.type === "bellu:navigate" && typeof event.data.path === "string") {
      var path = "/" + event.data.path.replace(/^\/+/, "");
      if (location.pathname + location.search !== path) {
        history.pushState(null, "", path);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
      clickWhenReady(event.data.click);
    }
  });

  // Inside the landing page, a wheel turn that the app cannot scroll any further scrolls the page instead.
  if (window.parent !== window) {
    var canScroll = function (node, dy) {
      for (; node && node !== document.documentElement; node = node.parentElement) {
        var style = getComputedStyle(node);
        if (!/(auto|scroll)/.test(style.overflowY) || node.scrollHeight <= node.clientHeight + 1) continue;
        if (dy > 0 ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 0) return true;
      }
      return false;
    };
    window.addEventListener(
      "wheel",
      function (event) {
        if (canScroll(event.target, event.deltaY)) return;
        window.parent.postMessage({ type: "bellu:wheel", deltaY: event.deltaY }, location.origin);
      },
      { passive: true },
    );
  }
})();
