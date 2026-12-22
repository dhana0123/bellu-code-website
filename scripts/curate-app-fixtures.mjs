// Cleans the recorded fixtures in public/app/fixtures for the public site:
// - replaces local home paths,
// - keeps one session (the CVE fix) with only its useful turns, tidies them (short prompt, no "finished" markers)
//   and ends it on a passing test run and a short summary, so the hero timeline reads as a finished fix,
// - trims the findings list.
// Run after scripts/record-app-fixtures.mjs:  node scripts/curate-app-fixtures.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const DIR = resolve("public/app/fixtures");
const SESSION = "ses_01MA9EFNPFZGV2DHQFZGDP59Z1";
const KEEP_SEQ = new Set([1, 13, 14, 15, 16, 17, 18]);
const FINDINGS_LIMIT = 200; // the recorded mix is ~140 findings

const read = (name) => JSON.parse(readFileSync(join(DIR, name), "utf8"));
const write = (name, record) => writeFileSync(join(DIR, name), JSON.stringify(record));
const body = (name) => JSON.parse(read(name).body);
const setBody = (name, value) => write(name, { status: 200, body: JSON.stringify(value) });

// 1. Local paths.
for (const name of readdirSync(DIR)) {
  const record = read(name);
  record.body = record.body.replaceAll("/home/ubuntu/", "/Users/dev/").replaceAll("/home/ubuntu", "/Users/dev");
  write(name, record);
}

// 2. Projects: drop the home folder.
const projects = body("project.json");
projects.data = projects.data.filter((p) => p.name !== "ubuntu");
setBody("project.json", projects);

// 3. Session list: only the curated session, shown as running.
const list = body("session__all_true.json");
list.data = list.data.filter((s) => s.id === SESSION).map((s) => ({ ...s, busy: false }));

const detailName = `session_${SESSION}.json`;
const detail = body(detailName);
setBody(detailName, { ...detail, busy: true });

// 4. Messages: the finding prompt and the fix turns, then a passing test run and a summary.
const messagesName = `session_${SESSION}_message.json`;
const messages = body(messagesName);
const PROMPT = [
  "Fix this security finding in this project.",
  "",
  "Finding: CVE-2026-97044 in golang.org/x/net v0.58.0",
  "Severity: medium",
  "Location: go.mod:1",
  "",
  "Remediation: upgrade golang.org/x/net to 0.64.0 or later.",
  "",
  "Make the smallest change that removes the vulnerability without changing intended behavior, then explain what you changed.",
].join("\n");
const kept = messages.data
  .filter((m) => KEEP_SEQ.has(m.message.seq))
  .map((m) => ({
    ...m,
    // No "Finished: tool_calls" markers between the steps.
    parts: m.parts
      .filter((part) => part.type !== "finish")
      .map((part) => (m.message.role === "user" && part.type === "text" ? { ...part, data: { ...part.data, text: PROMPT } } : part)),
  }));
const last = kept.at(-1);
const turn = last.message.turn_id;
const now = last.message.time_completed ?? last.message.time_created;
const id = (prefix, n) => `${prefix}_01MA9ZZZZZZZZZZZZZZZZZZZ${n}`;
const part = (msg, ordinal, type, data, at, extra = {}) => ({
  id: id("prt", `${msg}${ordinal}`), message_id: id("msg", msg), session_id: SESSION, ordinal, type, ...extra, data, time_created: at, time_updated: data.time_end ?? at,
});
const assistant = (msg, seq, at, parts) => ({
  message: {
    id: id("msg", msg), session_id: SESSION, seq, role: "assistant", turn_id: turn, agent: last.message.agent,
    provider_id: last.message.provider_id, model_id: last.message.model_id, outcome: "completed", finish_reason: "stop",
    time_created: at, time_completed: at + 9000,
  },
  parts,
});
kept.push(
  assistant("R1", 19, now + 2000, [
    part("R1", 0, "text", { text: "The build passes with `golang.org/x/net v0.64.0`. Running the tests for the packages that use `net/http` to confirm nothing regressed:" }, now + 2000),
    part("R1", 1, "tool", {
      tool: "shell",
      status: "completed",
      input: { command: "cd /Users/dev/bellu-code-next && go test ./internal/... ./cmd/...", timeout: 120000 },
      metadata: { exit: 0, truncated: false },
      output: "ok  \tbellu/internal/core/httpapi\t4.2s\nok  \tbellu/internal/core/agent\t3.1s\nok  \tbellu/internal/core/provider/openai\t0.8s\nok  \tbellu/internal/securitymcp\t0.6s\nok  \tbellu/cmd/bellu\t1.9s",
      time_start: now + 2500,
      time_end: now + 12600,
    }, now + 2500, { call_id: "toolu_demo_go_test" }),
  ]),
  assistant("R2", 20, now + 13000, [
    part("R2", 0, "text", {
      text: [
        "CVE-2026-97044 is fixed. Excessive CPU use in IDNA processing in `net/http` was patched in `golang.org/x/net` 0.64.0.",
        "",
        "- **`go.mod`**: raised `golang.org/x/net` from `v0.62.0` to `v0.64.0`, the version the advisory recommends.",
        "- **`go.sum`**: refreshed with `go mod tidy`. No other dependency changed except `golang.org/x/crypto`, which was already at `v0.60.0`.",
        "- **Checks**: `go build ./...` and the tests for `internal/...` and `cmd/...` all pass.",
        "",
        "No application code changed, so behavior stays the same. Run a scan again to confirm the finding is closed.",
      ].join("\n"),
    }, now + 13000),
  ]),
);
setBody(messagesName, { ...messages, data: kept });
// The session was last updated when the summary was written (static-api.js moves these times to "now").
list.data = list.data.map((s) => ({ ...s, time_updated: now + 13000 }));
setBody("session__all_true.json", list);
setBody(detailName, { ...detail, busy: false, time_updated: now + 13000 });

// 5. Scanners: bellu-code-next is mid-scan, so the Scanners page shows a live run.
const roots = body("experimental_scans_projects.json");
roots.items = roots.items.map((root) =>
  root.path.endsWith("/bellu-code-next")
    ? { ...root, status: "running", percent: 64, startedAt: new Date().toISOString(), endedAt: undefined }
    : root,
);
setBody("experimental_scans_projects.json", roots);

// 6. AI-BOM and Cloud-BOM: the recording server had both turned off (404), so they get sample documents in the
//    shape the app reads (components, incomplete, findings).
const doc = (components, findings = []) => ({ components, incomplete: [], findings });
const c = (type, name, version, ecosystem, licenses, location, properties = {}) => ({
  type, name, version, ecosystem, licenses, locations: location ? [location] : [], properties,
});
setBody("experimental_bom_ai.json", doc(
  [
    c("model", "claude-sonnet-4-6", "2026-10", "anthropic", ["Proprietary"], "bellu.json", { provider: "anthropic" }),
    c("model", "claude-haiku-4-5", "2025-10", "anthropic", ["Proprietary"], "bellu.json", { provider: "anthropic" }),
    c("model", "gpt-5", "2026-08", "openai", ["Proprietary"], "internal/core/provider/openai/openai.go", { provider: "openai" }),
    c("model", "gemini-2.5-pro", "2025-06", "google", ["Proprietary"], "internal/core/provider/google/google.go", { provider: "google" }),
    c("model", "text-embedding-3-large", "", "openai", ["Proprietary"], "internal/search/embed.go", { provider: "openai" }),
    c("model", "meta-llama/Llama-3.1-8B-Instruct", "main", "huggingface", ["llama3.1"], "tools/eval/models.yaml"),
    c("model", "sentence-transformers/all-MiniLM-L6-v2", "main", "huggingface", ["Apache-2.0"], "tools/eval/models.yaml"),
    c("agent", "build", "", "", [], ".bellu/agents/build.md", { tools: "read, edit, shell, scan" }),
    c("agent", "seek", "", "", [], ".bellu/agents/seek.md", { tools: "read, cve_lookup" }),
    c("mcp-server", "github", "0.9.2", "npm", ["MIT"], ".bellu/mcp.json"),
    c("mcp-server", "filesystem", "2025.7.1", "npm", ["MIT"], ".bellu/mcp.json"),
    c("library", "@anthropic-ai/sdk", "0.62.0", "npm", ["MIT"], "web/package.json"),
    c("library", "openai", "5.12.0", "npm", ["Apache-2.0"], "web/package.json"),
  ],
  [
    { id: "ai-1", rule: "ai.agent.shell-without-approval", severity: "high", component: "build", version: "", message: "Agent can run shell commands without asking first." },
    { id: "ai-2", rule: "ai.model.unpinned", severity: "medium", component: "gemini-2.5-pro", version: "2025-06", message: "Model version is not pinned." },
  ],
));
setBody("experimental_bom_cloud.json", doc(
  [
    c("s3-bucket", "logs-prod", "", "aws", [], "arn:aws:s3:::logs-prod", { region: "us-east-1", public: "true" }),
    c("s3-bucket", "assets-cdn", "", "aws", [], "arn:aws:s3:::assets-cdn", { region: "us-east-1" }),
    c("iam-role", "ci-deployer", "", "aws", [], "arn:aws:iam::123456789012:role/ci-deployer", { attached: "AdministratorAccess" }),
    c("ec2-instance", "api-1", "t3.large", "aws", [], "arn:aws:ec2:us-east-1:123456789012:instance/i-0a1b2c3d", { region: "us-east-1" }),
    c("ec2-instance", "api-2", "t3.large", "aws", [], "arn:aws:ec2:us-east-1:123456789012:instance/i-0e5f6a7b", { region: "us-east-1" }),
    c("lambda-function", "thumbnailer", "nodejs20.x", "aws", [], "arn:aws:lambda:us-east-1:123456789012:function:thumbnailer"),
    c("rds-instance", "orders-db", "postgres 16.4", "aws", [], "arn:aws:rds:us-east-1:123456789012:db:orders-db"),
    c("security-group", "sg-web", "", "aws", [], "arn:aws:ec2:us-east-1:123456789012:security-group/sg-0c1d", { ingress: "0.0.0.0/0:22" }),
    c("gke-cluster", "prod-gke", "1.31", "gcp", [], "projects/acme-prod/locations/us-central1/clusters/prod-gke"),
    c("storage-bucket", "acme-backups", "", "gcp", [], "projects/acme-prod/buckets/acme-backups"),
    c("service-account", "deploy@acme-prod", "", "gcp", [], "projects/acme-prod/serviceAccounts/deploy", { role: "roles/owner" }),
    c("storage-account", "acmeprodlogs", "", "azure", [], "/subscriptions/0000/resourceGroups/prod/providers/Microsoft.Storage/storageAccounts/acmeprodlogs"),
  ],
  [
    { id: "cl-1", rule: "aws.s3.public-read", severity: "critical", component: "logs-prod", version: "", message: "Bucket allows public read." },
    { id: "cl-2", rule: "aws.ec2.sg-open-ssh", severity: "high", component: "sg-web", version: "", message: "Security group allows SSH from anywhere." },
    { id: "cl-3", rule: "gcp.iam.owner-service-account", severity: "high", component: "deploy@acme-prod", version: "", message: "Service account has the owner role." },
  ],
));

// 7. Scan logs: the server no longer keeps the event streams of these scans, so each scan root gets a sample
//    stream in the server's SSE format (engine starts and ends, files read, progress, done). The file paths are
//    the evidence files of the recorded findings of that project. static-api.js serves them for
//    /api/experimental/scans/{id}/events and keeps a running scan's stream open.
const recordedFindings = body(readdirSync(DIR).find((n) => n.startsWith("experimental_findings__"))).items;
const ENGINE_TYPES = {
  secrets: ["secret"],
  iac: ["misconfiguration"],
  code: ["code_vulnerability"],
  crypto: ["code_vulnerability"],
  vuln: ["vulnerability"],
  sbom: ["vulnerability"],
  ai: ["misconfiguration"],
};
const filesFor = (assetId, engine) => {
  const types = ENGINE_TYPES[engine] ?? [];
  const files = recordedFindings
    .filter((f) => f.assetId === assetId && types.includes(f.type))
    .flatMap((f) => f.evidence.filter((e) => e.kind === "file").map((e) => e.ref.replace(/:\d+$/, "")));
  return [...new Set(files)].slice(0, 3);
};
for (const root of roots.items) {
  if (!root.scanId) continue;
  const start = Date.parse(root.startedAt ?? new Date().toISOString());
  const running = root.status === "running";
  const engines = root.engines.map((e) => e.name);
  // A running scan has finished about two thirds of its engines.
  const finished = running ? Math.ceil(engines.length * 0.64) : engines.length;
  const frames = [];
  let seq = 0;
  const event = (fields, at) => {
    seq += 1;
    frames.push(`id: ${seq}\nevent: event\ndata: ${JSON.stringify({ seq, ts: new Date(start + at).toISOString(), ...fields })}\n`);
  };
  engines.slice(0, running ? finished + 1 : engines.length).forEach((engine, index) => {
    const at = index * 3000;
    event({ kind: "engine_start", engine }, at);
    filesFor(root.assetId, engine).forEach((file, n) => event({ kind: "file", engine, file }, at + 400 + n * 300));
    if (index < finished) {
      event({ kind: "engine_end", engine, status: "ran" }, at + 2600);
      const percent = Math.round(((index + 1) / engines.length) * 100);
      frames.push(`event: progress\ndata: ${JSON.stringify({ percent: running ? Math.min(percent, root.percent ?? 64) : percent })}\n`);
    }
  });
  if (!running) frames.push(`event: done\ndata: ${JSON.stringify({ status: root.status })}\n`);
  write(`experimental_scans_${root.scanId}_events.json`, { status: 200, stream: true, open: running, body: frames.join("\n") + "\n" });
}

// 8. Findings: a shorter list keeps the page light.
const findingsName = readdirSync(DIR).find((n) => n.startsWith("experimental_findings__"));
if (findingsName && existsSync(join(DIR, findingsName))) {
  const findings = body(findingsName);
  findings.items = findings.items.slice(0, FINDINGS_LIMIT);
  setBody(findingsName, findings);
}
console.log("curated", readdirSync(DIR).length, "fixtures");
