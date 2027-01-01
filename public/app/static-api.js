// Runs the bellu-code-next web app on the landing page with static data. Loaded before the app bundle.
//
// Query options of /app/index.html:
//   page=<path>        app route to open, e.g. security/scanners or session/<id>
//   theme=dark|light   colour scheme
//   nav=0              start with the side navigation collapsed
//   click=<selector>   once the page has rendered, click the first element that matches (opens a dock tab)
//   multi=1            the session list shows more agents working in parallel on the same project
//   ask=1              the session waits for approval of a shell command (the permission prompt)
//   files=1            open the Files panel of the session and show a sample source file
//   clickText=<text>   with click: only an element whose text is exactly this
//
// GET /api/... calls are answered from ./fixtures (recorded by scripts/record-app-fixtures.mjs and cleaned by
// scripts/curate-app-fixtures.mjs). Findings filters are applied here. Starting a scan and "Fix" on a finding are
// played as a live demo (see "Live demo" below); other writes succeed without doing anything.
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
      // A missing fixture is a 404, or the dev server's HTML fallback page.
      if (!res.ok || !/json/.test(res.headers.get("content-type") || "")) return null;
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

  // ---- Live demo: a scan that runs, and a Fix that starts a session whose agent works step by step. ----
  //
  // POST /api/experimental/scans/projects starts a scan of that project: its recorded event stream is replayed
  // with fresh times, and the project reports "running" until the stream is done. POST /api/session plus
  // POST /api/session/{id}/prompt (what "Fix" sends) create a new session and replay the curated session's agent
  // turns into it through the global event stream. window.__belluDemo tells the landing page when a run is going.
  var CURATED = "ses_01MA9EFNPFZGV2DHQFZGDP59Z1";
  var DEMO_PREFIX = "ses_01MAD3M0F1X";
  var demo = { scan: null, scanRuns: 0, session: null, sessionRuns: 0 };
  window.__belluDemo = { scanning: false, streaming: false };
  var bodyOf = function (input, init) {
    var raw = init && init.body;
    if (typeof raw !== "string") return Promise.resolve({});
    try { return Promise.resolve(JSON.parse(raw)); } catch (e) { return Promise.resolve({}); }
  };
  var parseFrames = function (text) {
    return text.split(/\n\n+/).filter(function (f) { return f.trim(); });
  };
  // The scan roots, with the demo scan's state laid over the recorded one.
  var scanRoots = function () {
    return loadFixture("experimental_scans_projects.json").then(function (rec) {
      var data = JSON.parse(rec.body);
      var run = demo.scan;
      if (run) {
        data.items = data.items.map(function (root) {
          if (root.path !== run.path) return root;
          var next = Object.assign({}, root, { scanId: run.scanId, startedAt: new Date(run.started).toISOString(), lastTriggeredAt: new Date(run.started).toISOString() });
          if (run.done) {
            next.status = "succeeded";
            next.endedAt = new Date(run.ended).toISOString();
            delete next.percent;
          } else {
            next.status = "running";
            next.percent = run.percent;
            delete next.endedAt;
            next.engines = root.engines.map(function (e) { return Object.assign({}, e, { status: "running" }); });
          }
          return next;
        });
      }
      return json(data);
    });
  };
  var startScan = function (input, init) {
    return bodyOf(input, init).then(function (body) {
      return loadFixture("experimental_scans_projects.json").then(function (rec) {
        var root = JSON.parse(rec.body).items.find(function (r) { return r.path === body.directory; });
        if (!root) return json({ error: "not_found" }, 404);
        demo.scanRuns += 1;
        demo.scan = { path: root.path, recorded: root.scanId, scanId: "ps_demo" + demo.scanRuns, started: Date.now(), percent: 0, done: false };
        window.__belluDemo.scanning = true;
        return json({ scanId: demo.scan.scanId });
      });
    });
  };
  // The demo scan's events: the recorded frames of that project, one every 220 ms, then "done".
  var liveScanStream = function (run) {
    return realFetch("/app/fixtures/" + fixtureName("/api/experimental/scans/" + run.recorded + "/events", "")).then(function (res) {
      return res.ok ? res.json() : { body: "" };
    }).then(function (rec) {
      var frames = parseFrames(rec.body || "").filter(function (f) { return !/^event: done/m.test(f); });
      var encoder = new TextEncoder();
      var timer;
      return new Response(new ReadableStream({
        start: function (controller) {
          var index = 0;
          var send = function () {
            if (index < frames.length) {
              var frame = frames[index].replace(/"ts":"[^"]*"/, '"ts":"' + new Date().toISOString() + '"');
              var progress = frame.match(/"percent":(\d+)/);
              if (progress && /^event: progress/m.test(frame)) run.percent = Number(progress[1]);
              controller.enqueue(encoder.encode(frame + "\n\n"));
              index += 1;
              timer = setTimeout(send, 220);
              return;
            }
            run.done = true;
            run.ended = Date.now();
            window.__belluDemo.scanning = false;
            controller.enqueue(encoder.encode('event: done\ndata: {"status":"succeeded"}\n\n'));
            controller.close();
          };
          // A stream reopened after the run finished only replays it.
          if (run.done) {
            frames.forEach(function (f) { controller.enqueue(encoder.encode(f + "\n\n")); });
            controller.enqueue(encoder.encode('event: done\ndata: {"status":"succeeded"}\n\n'));
            controller.close();
            return;
          }
          send();
        },
        cancel: function () { clearTimeout(timer); },
      }), { status: 200, headers: { "content-type": "text/event-stream" } });
    });
  };
  // The global event stream (/api/event): a stand-in EventSource that the demo session writes to.
  var sources = [];
  var eventId = 1000;
  var emit = function (type, data, withId) {
    var init = { data: JSON.stringify(data) };
    if (withId !== false) init.lastEventId = String((eventId += 1));
    sources.forEach(function (source) {
      if (source.readyState === 2) return;
      (source.listeners[type] || []).forEach(function (fn) { fn(new MessageEvent(type, init)); });
    });
  };
  window.EventSource = function () {
    var self = this;
    this.readyState = 1;
    this.listeners = {};
    this.close = function () { self.readyState = 2; };
    this.addEventListener = function (type, fn) { (self.listeners[type] = self.listeners[type] || []).push(fn); };
    this.removeEventListener = function (type, fn) {
      self.listeners[type] = (self.listeners[type] || []).filter(function (f) { return f !== fn; });
    };
    sources.push(this);
    setTimeout(function () {
      if (typeof self.onopen === "function") self.onopen(new Event("open"));
    }, 0);
  };
  var demoInfo = function () {
    return loadFixture("session_" + CURATED + ".json").then(function (rec) {
      var base = JSON.parse(rec.body);
      var s = demo.session;
      return Object.assign({}, base, {
        id: s.id, busy: s.busy, time_created: s.created, time_updated: s.updated,
        tokens_input: 0, tokens_output: 0, tokens_cache_read: 0, tokens_cache_write: 0, cost: 0,
      });
    });
  };
  var createSession = function () {
    var previous = demo.session;
    demo.sessionRuns += 1;
    var now = Date.now();
    demo.session = { id: DEMO_PREFIX + String(demo.sessionRuns).padStart(13, "0"), busy: true, created: now, updated: now, messages: [], timers: [] };
    if (previous) {
      previous.timers.forEach(clearTimeout);
      emit("session.deleted", { session_id: previous.id });
    }
    return demoInfo().then(function (info) {
      emit("session.created", { session: Object.assign({}, info, { busy: undefined }) });
      return json(info);
    });
  };
  // Replays the curated agent turns into the demo session: each message opens, its text grows a few words at a
  // time, tools show as running and then complete, and the session goes idle at the end.
  // While the agent works, the timeline follows its newest output, until the visitor scrolls, clicks or types.
  var touched = false;
  ["wheel", "pointerdown", "touchstart", "keydown"].forEach(function (type) {
    window.addEventListener(type, function (event) { if (event.isTrusted) touched = true; }, { capture: true, passive: true });
  });
  var follow = function () {
    if (touched) return;
    requestAnimationFrame(function () {
      var timeline = document.querySelector("[data-timeline]");
      if (timeline) timeline.scrollTo({ top: timeline.scrollHeight, behavior: "smooth" });
    });
  };
  var runSession = function (text) {
    touched = false;
    var s = demo.session;
    var at = function (ms, fn) { s.timers.push(setTimeout(fn, ms)); };
    var id = function (prefix, n) { return prefix + "_" + s.id.slice(4) + "_" + n; };
    var turn = id("trn", "1");
    var now = Date.now();
    var user = {
      message: { id: id("msg", "u"), session_id: s.id, seq: 1, role: "user", turn_id: turn, agent: "build", time_created: now },
      parts: [{ id: id("prt", "u0"), message_id: id("msg", "u"), session_id: s.id, ordinal: 0, type: "text", data: { text: text }, time_created: now, time_updated: now }],
    };
    s.messages = [user];
    window.__belluDemo.streaming = true;
    emit("message.updated", { message: user.message });
    emit("message.part.updated", { part: user.parts[0] });
    loadFixture("session_" + CURATED + "_message.json").then(function (rec) {
      var turns = JSON.parse(rec.body).data.filter(function (m) { return m.message.role === "assistant"; });
      var clock = 1200;
      turns.forEach(function (entry, index) {
        var mid = id("msg", "a" + index);
        var seq = index + 2;
        var message = Object.assign({}, entry.message, { id: mid, session_id: s.id, seq: seq, turn_id: turn });
        delete message.time_completed;
        var live = { message: message, parts: [] };
        at(clock, function () {
          message.time_created = Date.now();
          s.messages.push(live);
          s.updated = Date.now();
          emit("message.updated", { message: message });
          follow();
        });
        clock += 300;
        entry.parts.forEach(function (source, ordinal) {
          var pid = id("prt", "a" + index + "_" + ordinal);
          // time_created is set when the part first shows; tool durations are measured from it.
          var part = Object.assign({}, source, { id: pid, message_id: mid, session_id: s.id, ordinal: ordinal, time_created: 0 });
          var put = function (data) {
            var t = Date.now();
            var next = Object.assign({}, part, { data: data, time_created: part.time_created || t, time_updated: t });
            part = next;
            var i = live.parts.findIndex(function (p) { return p.id === pid; });
            if (i === -1) live.parts.push(next); else live.parts[i] = next;
            emit("message.part.updated", { part: next });
            follow();
          };
          if (source.type === "text" || source.type === "reasoning") {
            var words = String(source.data.text || "").split(/(\s+)/);
            var shown = "";
            for (var w = 0; w < words.length; w += 6) {
              (function (chunk) {
                at(clock, function () { shown += chunk; put(Object.assign({}, source.data, { text: shown })); });
              })(words.slice(w, w + 6).join(""));
              clock += 45;
            }
            clock += 250;
          } else if (source.type === "tool") {
            var running = Object.assign({}, source.data, { status: "running", time_start: 0 });
            delete running.output;
            delete running.time_end;
            delete running.metadata;
            var runFor = source.data.tool === "shell" ? 1800 : 900;
            at(clock, function () { running.time_start = Date.now(); put(running); });
            clock += runFor;
            at(clock, function () {
              put(Object.assign({}, source.data, { status: "completed", time_start: running.time_start, time_end: Date.now() }));
            });
            clock += 350;
          }
        });
        at(clock, function () {
          message.time_completed = Date.now();
          emit("message.updated", { message: Object.assign({}, message) });
        });
        clock += 400;
      });
      at(clock, function () {
        s.busy = false;
        s.updated = Date.now();
        window.__belluDemo.streaming = false;
        emit("session.idle", { outcome: "completed", session_id: s.id, turn_id: turn });
      });
    });
    return json({ message_id: user.message.id, turn_id: turn });
  };
  // Sample project shown in the Files panel of a session (GET /api/session/{id}/tree and /file).
  var SAMPLE_FILES = {
    "go.mod": [
      "module github.com/bellu/bellu-ai-cyber",
      "",
      "go 1.23",
      "",
      "require (",
      "\tgolang.org/x/crypto v0.60.0",
      "\tgolang.org/x/net v0.64.0",
      ")",
      "",
    ].join("\n"),
    "go.sum": [
      "golang.org/x/crypto v0.60.0 h1:Zk3q0mXyZB5n1o8mWc8w0d1V3kQfJc2Yt9uB1pLr6sA=",
      "golang.org/x/crypto v0.60.0/go.mod h1:7RkH2f1bQ0nYw9dQe4cTt8uXxS5oLpC3mVg1aZyN0dE=",
      "golang.org/x/net v0.64.0 h1:Qm8d2TnZr4Wc1yHj9oXb5sVfL3uKe7gPaA0iNtRlCzU=",
      "golang.org/x/net v0.64.0/go.mod h1:Lh5v9EwYc2bXr1TqZk8oNd3uJf7sPaQ0mCyGtA4RnIw=",
      "",
    ].join("\n"),
    "README.md": [
      "# bellu-ai-cyber",
      "",
      "Security agents that scan a project and explain what they find.",
      "",
      "## Run",
      "",
      "    go run ./cmd/server",
      "",
      "## Test",
      "",
      "    go test ./...",
      "",
    ].join("\n"),
    "cmd/server/main.go": [
      "package main",
      "",
      "import (",
      "\t\"log\"",
      "\t\"net/http\"",
      "",
      "\tapp \"github.com/bellu/bellu-ai-cyber/internal/http\"",
      ")",
      "",
      "func main() {",
      "\tsrv := app.NewServer(app.Config{Addr: \":8080\"})",
      "\tlog.Printf(\"listening on %s\", srv.Addr)",
      "\tif err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {",
      "\t\tlog.Fatal(err)",
      "\t}",
      "}",
      "",
    ].join("\n"),
    "internal/http/server.go": [
      "package http",
      "",
      "import (",
      "\t\"net/http\"",
      "\t\"time\"",
      ")",
      "",
      "// Config holds the settings of the HTTP server.",
      "type Config struct {",
      "\tAddr string",
      "}",
      "",
      "// NewServer returns a server with timeouts set, so a slow client cannot hold a connection open.",
      "func NewServer(cfg Config) *http.Server {",
      "\tmux := http.NewServeMux()",
      "\tmux.HandleFunc(\"/healthz\", func(w http.ResponseWriter, r *http.Request) {",
      "\t\tw.WriteHeader(http.StatusOK)",
      "\t})",
      "\treturn &http.Server{",
      "\t\tAddr:              cfg.Addr,",
      "\t\tHandler:           mux,",
      "\t\tReadHeaderTimeout: 5 * time.Second,",
      "\t\tIdleTimeout:       60 * time.Second,",
      "\t}",
      "}",
      "",
    ].join("\n"),
    "internal/http/server_test.go": [
      "package http",
      "",
      "import (",
      "\t\"net/http\"",
      "\t\"net/http/httptest\"",
      "\t\"testing\"",
      ")",
      "",
      "func TestHealthz(t *testing.T) {",
      "\tsrv := NewServer(Config{Addr: \":0\"})",
      "\trec := httptest.NewRecorder()",
      "\tsrv.Handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, \"/healthz\", nil))",
      "\tif rec.Code != http.StatusOK {",
      "\t\tt.Fatalf(\"got %d, want %d\", rec.Code, http.StatusOK)",
      "\t}",
      "}",
      "",
    ].join("\n"),
    "internal/auth/token.go": [
      "package auth",
      "",
      "import (",
      "\t\"crypto/rand\"",
      "\t\"encoding/hex\"",
      ")",
      "",
      "// NewToken returns a random 32-byte token as hex.",
      "func NewToken() (string, error) {",
      "\tb := make([]byte, 32)",
      "\tif _, err := rand.Read(b); err != nil {",
      "\t\treturn \"\", err",
      "\t}",
      "\treturn hex.EncodeToString(b), nil",
      "}",
      "",
    ].join("\n"),
  };
  // Lists one folder of SAMPLE_FILES: folders first, then files, each sorted by name ignoring case.
  var sampleTree = function (dir) {
    var prefix = dir ? dir.replace(/\/+$/, "") + "/" : "";
    var seen = {};
    var entries = [];
    Object.keys(SAMPLE_FILES).forEach(function (path) {
      if (path.indexOf(prefix) !== 0) return;
      var rest = path.slice(prefix.length);
      var slash = rest.indexOf("/");
      var name = slash === -1 ? rest : rest.slice(0, slash);
      if (seen[name]) return;
      seen[name] = true;
      entries.push({ dir: slash !== -1, name: name, path: prefix + name });
    });
    entries.sort(function (a, b) {
      return a.dir !== b.dir ? (a.dir ? -1 : 1) : a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
    });
    return { entries: entries, path: dir || "", truncated: false };
  };
  var isDemoSession = function (sid) { return !!(demo.session && sid === demo.session.id); };
  window.fetch = function (input, init) {
    var url = new URL(typeof input === "string" || input instanceof URL ? String(input) : input.url, location.href);
    if (!url.pathname.startsWith("/api/")) return realFetch(input, init);
    var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (url.pathname === "/api/event") return Promise.resolve(silentStream());
    if (url.pathname === "/api/experimental/scans/projects") return method === "POST" ? startScan(input, init) : scanRoots();
    var scanEvents = url.pathname.match(/^\/api\/experimental\/scans\/([^/]+)\/events$/);
    if (scanEvents && demo.scan && scanEvents[1] === demo.scan.scanId) return liveScanStream(demo.scan);
    if (/\/events$/.test(url.pathname)) return scanStream(url);
    if (method === "POST" && url.pathname === "/api/session") return createSession();
    var prompt = url.pathname.match(/^\/api\/session\/([^/]+)\/prompt$/);
    if (method === "POST" && prompt && isDemoSession(prompt[1])) {
      return bodyOf(input, init).then(function (body) { return runSession(body.text || "Fix this security finding."); });
    }
    if (method !== "GET") return Promise.resolve(json("{}"));
    if (params.get("ask") === "1" && url.pathname === "/api/permission/request") {
      return Promise.resolve(json({ data: [{ id: "per_demo", session_id: "ses_01MA9EFNPFZGV2DHQFZGDP59Z1", tool: "shell", target: "go test ./... && git push origin fix/golang-net", save: ["go test *"] }] }));
    }
    if (params.get("multi") === "1" && url.pathname === "/api/session" && !demo.session) {
      return loadFixture("session__all_true.json").then(function (rec) {
        var list = JSON.parse(rec.body);
        var base = list.data[0];
        var titles = [["Add rate limiting to the login API", true], ["Upgrade lodash and fix the failing tests", true], ["Write tests for the billing module", true], ["Migrate CI to cached builds", false]];
        var now = Date.now();
        titles.forEach(function (t, i) {
          list.data.push(Object.assign({}, base, { id: "ses_demo_multi_" + i, title: t[0], busy: t[1], time_updated: now - (i + 1) * 60000, time_created: now - (i + 2) * 600000 }));
        });
        return json(list);
      });
    }
    var sampleRoute = url.pathname.match(/^\/api\/session\/[^/]+\/(tree|file)$/);
    if (sampleRoute && sampleRoute[1] === "tree") return Promise.resolve(json(sampleTree(url.searchParams.get("path") || "")));
    if (sampleRoute && sampleRoute[1] === "file") {
      var wanted = url.searchParams.get("path") || "";
      if (!Object.prototype.hasOwnProperty.call(SAMPLE_FILES, wanted)) return Promise.resolve(json({ error: "not_found" }, 404));
      return Promise.resolve(json({ binary: false, content: SAMPLE_FILES[wanted], size: SAMPLE_FILES[wanted].length, truncated: false }));
    }
    if (demo.session) {
      var sid = demo.session.id;
      if (url.pathname === "/api/session/" + sid) return demoInfo().then(function (info) { return json(info); });
      if (url.pathname === "/api/session/" + sid + "/message") return Promise.resolve(json({ data: demo.session.messages }));
      if (url.pathname === "/api/session") {
        var listName = fixtureName(url.pathname, url.search.slice(1));
        return loadFixture(listName).then(function (rec) {
          var listBody = rec ? withFreshTimes(listName, rec) : Promise.resolve('{"data":[]}');
          return Promise.all([listBody, demoInfo()]).then(function (got) {
            var list = JSON.parse(got[0]);
            list.data = [got[1]].concat(list.data || []);
            return json(list);
          });
        });
      }
      // Everything else about the demo session (context, stats, diff, inbox ...) reads like the curated one.
      if ((url.pathname + url.search).indexOf(sid) !== -1) {
        url = new URL((url.pathname + url.search).split(sid).join(CURATED), location.href);
      }
    }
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
  // files=1: open the Files panel, then expand internal > http and open server.go in the viewer.
  if (params.get("files") === "1") {
    var fileSteps = [
      function () {
        var buttons = Array.prototype.slice.call(document.querySelectorAll("button"));
        return buttons.find(function (n) { return n.textContent.trim() === "Files"; });
      },
    ].concat(["internal", "http", "server.go"].map(function (label) {
      return function () {
        var tree = document.querySelector('[role="tree"]');
        if (!tree) return null;
        var buttons = Array.prototype.slice.call(tree.querySelectorAll("button"));
        return buttons.find(function (n) { return n.textContent.trim() === label; });
      };
    }));
    var fileStep = 0;
    var fileTries = 0;
    var fileTimer = setInterval(function () {
      fileTries += 1;
      var node = fileSteps[fileStep]();
      if (node) {
        node.click();
        fileStep += 1;
        fileTries = 0;
        if (fileStep >= fileSteps.length) clearInterval(fileTimer);
      } else if (fileTries > 40) {
        clearInterval(fileTimer);
      }
    }, 300);
  }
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
