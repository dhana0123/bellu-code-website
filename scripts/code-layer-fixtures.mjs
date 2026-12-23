// Writes the fixtures the "Code layer" tab of the landing page needs (public/app/fixtures): the Customize page
// lists skills, MCP servers, plugins and commands that the recorded session did not have.
// Run:  node scripts/code-layer-fixtures.mjs
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
const DIR = resolve("public/app/fixtures");
const put = (name, value) => writeFileSync(join(DIR, name), JSON.stringify({ status: 200, body: JSON.stringify(value) }));
const skill = (name, description, source, plugin) => ({
  name,
  description,
  enabled: true,
  source,
  ...(plugin ? { plugin } : {}),
  path: `/Users/dev/bellu-ai-cyber/.bellu/skills/${name}/SKILL.md`,
  content: `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${name}\n\nSteps the agent follows every time.\n`,
});
put("skill.json", {
  skills: [
    skill("release-notes", "Draft release notes from merged pull requests since the last tag.", "project"),
    skill("write-tests", "Add table-driven tests for a changed function, run them and fix failures.", "project"),
    skill("deploy-staging", "Build the image, push it and roll out to staging with a smoke test.", "project"),
    skill("code-review", "Review a diff for bugs, missing tests and risky changes before merge.", "global"),
    skill("db-migration", "Write a reversible migration and check it on a copy of the schema.", "global"),
  ],
  warnings: [],
});
put("config.json", {
  mcp: {
    github: { type: "remote", url: "https://api.githubcopilot.com/mcp/", enabled: true },
    postgres: { type: "local", command: ["npx", "-y", "@modelcontextprotocol/server-postgres"], enabled: true },
    sentry: { type: "remote", url: "https://mcp.sentry.dev/mcp", enabled: true },
  },
  plugins: {
    "bellu-notify": { command: ["node", ".bellu/plugins/notify.js"], enabled: true },
    "env-guard": { command: ["node", ".bellu/plugins/env-guard.js"], enabled: true },
  },
  instructions: ["AGENTS.md", "docs/conventions.md"],
});
put("mcp.json", {
  data: [
    { name: "github", status: "connected", auth: "none", tools: 26 },
    { name: "postgres", status: "connected", auth: "none", tools: 8 },
    { name: "sentry", status: "connected", auth: "authorized", tools: 12 },
  ],
});
put("plugin.json", {
  data: [
    { name: "bellu-notify", status: "running", config: null, hooks: ["session.idle", "permission.asked"], providers: null, restarts: 0, tools: ["notify"] },
    { name: "env-guard", status: "running", config: null, hooks: ["tool.execute.before"], providers: null, restarts: 0, tools: null },
  ],
});
put("command.json", {
  data: [
    { name: "review", description: "Review the current changes", source: "file" },
    { name: "test", description: "Run the tests and fix failures", hint: "[package]", source: "file" },
    { name: "deploy", description: "Deploy the branch to staging", hint: "<env>", source: "file" },
    { name: "undo", description: "Roll back the last turn and its file changes", source: "builtin" },
    { name: "redo", description: "Restore what /undo rolled back", source: "builtin" },
    { name: "compact", description: "Summarize the conversation to free context", source: "builtin" },
  ],
});
