// Features of the product explorer. `built: false` marks a feature the app does not have yet: it stays out of
// the list until it ships. Set SHOW_UNBUILT_FEATURES to true to preview the full list.
export const SHOW_UNBUILT_FEATURES = false;
// `page` is the app route shown in the card (public/app, static data); its `item` query opens the right dock on
// that finding or package. `dock` names an element to click once the page shows (the Logs or Changes tab).
export const allSecurityStages = {
  discover: {
    label: "Discover",
    features: [
      { id: "dependency-inventory", page: "security/bom?item=" + encodeURIComponent("pkg:cargo/adler2@2.0.1") + "", built: true, title: "Dependency inventory", description: "Every package in your project with its version, ecosystem and license, from the SBOM bellu-scan builds." },
      { id: "code-analysis", page: "security/findings?type=code_vulnerability&item=066fb2f903a93e7465ab13a83d179f8d", built: true, title: "Code analysis", description: "Data-flow analysis finds injection, path traversal and request forgery in your own code." },
      { id: "secret-discovery", page: "security/findings?type=secret&item=000606ef8c63fb32f4c31a4230209a8f", built: true, title: "Secret discovery", description: "API keys, tokens and passwords found in files and git history, with the values redacted." },
    ],
  },
  assess: {
    label: "Assess",
    features: [
      { id: "risk-prioritization", page: "security/findings?severity=critical&item=0d49de86d3fb4e152b312bb9ce8a8184", built: true, title: "Risk prioritization", description: "Filter findings by severity to see what to review first." },
      { id: "exposure-context", page: "security/bom?tab=cloudbom", built: false, title: "Exposure context", description: "Organize sample findings by source and inspect their current review status." },
      { id: "impact-review", page: "security/findings?type=vulnerability&item=02e25609eb629d6aa4d3d3fd76bb1e8e", built: true, title: "Impact review", description: "Known CVEs in your dependencies, with the affected package and the version that fixes it." },
    ],
  },
  prevent: {
    label: "Prevent",
    features: [
      { id: "secure-workflows", page: "security/scanners", built: false, title: "Secure workflows", description: "Review sample checks alongside their source and priority before changes move forward." },
      { id: "policy-checks", page: "security/findings?type=misconfiguration&item=001be1a5d67ba10deedc8fdd74f7de94", built: true, title: "Policy checks", description: "Infrastructure-as-code checks flag misconfigurations in Terraform, Kubernetes, Docker and cloud templates." },
      { id: "change-review", page: "security/scanners", built: false, title: "Change review", description: "Search the sample queue and select a row to inspect its summary." },
    ],
  },
  detect: {
    label: "Detect",
    features: [
      { id: "continuous-monitoring", page: "security/scanners", dock: { selector: 'button[aria-label="Logs of bellu-ai-cyber"]' }, built: true, title: "Continuous monitoring", description: "Scanners run on each project, with auto-scan and live progress for every engine." },
      { id: "alert-triage", page: "security/findings?severity=high", built: false, title: "Alert triage", description: "Group sample alerts by priority, source, or status to make review easier." },
      { id: "anomaly-review", page: "security/findings", built: false, title: "Anomaly review", description: "Select a finding to highlight it, or search for a particular source or issue." },
    ],
  },
  manage: {
    label: "Manage",
    features: [
      { id: "findings-overview", page: "security/findings?item=0d49de86d3fb4e152b312bb9ce8a8184", built: true, title: "Findings overview", description: "All findings of all projects in one list, grouped by status, with severity, location and age." },
      { id: "team-ownership", page: "security/findings?status=open", built: false, title: "Team ownership", description: "Organize sample work by finding source and review state." },
      { id: "security-posture", page: "security/bom?tab=aibom", built: false, title: "Security posture", description: "Use the sample queue to review priority distribution and open items." },
    ],
  },
  fix: {
    label: "Fix",
    features: [
      { id: "guided-remediation", page: "session/ses_01MA9EFNPFZGV2DHQFZGDP59Z1", dock: { selector: "button", text: "Changes" }, built: true, title: "Guided remediation", description: "Fix a finding from the list: Bellu Code opens a session that upgrades the package, then builds and tests the change." },
      { id: "patch-validation", page: "security/scanners", built: false, title: "Patch validation", description: "Group findings by status to distinguish open work from resolved sample items." },
      { id: "regression-checks", page: "security/scanners", built: false, title: "Regression checks", description: "Search and review sample checks, then select a row to focus its details." },
    ],
  },
};
export const secureStages = Object.fromEntries(
  Object.entries(allSecurityStages)
    .map(([id, stage]) => [id, { ...stage, features: stage.features.filter((f) => f.built || SHOW_UNBUILT_FEATURES) }])
    .filter(([, stage]) => stage.features.length > 0),
);


// Code layer: what the coding agent does, shown on the real app pages. `app` is what the frame needs when it starts
// (`nav` "1" shows the side navigation; `flags` are static-api.js options). The app fills the card like the
// Secure layer does.
export const SESSION_PAGE = "session/ses_01MA9EFNPFZGV2DHQFZGDP59Z1";
export const codeStages = {
  models: {
    label: "Models and devices",
    features: [
      { id: "any-model", page: SESSION_PAGE, click: { selector: "[data-model-chip]" }, title: "Any model", description: "200+ LLM providers through Models.dev, including local models." },
      { id: "any-device", page: SESSION_PAGE, app: { nav: "1" }, title: "Any device", description: "A desktop app for Windows, macOS and Linux, with the same sessions, skills and tools." },
      { id: "multi-session", page: SESSION_PAGE, app: { nav: "1", flags: "multi=1&files=1" }, title: "Multi-session", description: "Start multiple agents in parallel on the same project." },
    ],
  },
  extend: {
    label: "Extend",
    features: [
      { id: "plugins", page: "customize?tab=plugins", title: "Plugins", description: "Write plugins to hook into events and extend Bellu Code with your own logic." },
      { id: "mcp-servers", page: "customize?tab=mcp", title: "MCP servers", description: "Connect local and remote MCP servers to give agents new tools." },
      { id: "custom-agents", page: "customize?tab=subagents", title: "Custom agents", description: "Create specialized agents with their own prompts, models and tools." },
      { id: "agent-skills", page: "customize?tab=skills", title: "Agent skills", description: "Teach agents reusable workflows with SKILL.md files." },
      { id: "custom-commands", page: "customize?tab=commands", title: "Custom commands", description: "Turn repetitive tasks into slash commands you can run anytime." },
    ],
  },
  control: {
    label: "Control",
    features: [
      { id: "permissions", page: SESSION_PAGE, app: { flags: "ask=1" }, title: "Permissions", description: "Choose which actions run automatically and which need your approval." },
      { id: "undo-and-redo", page: SESSION_PAGE, title: "Undo and redo", description: "Roll back recent changes to your files and conversation with /undo." },
    ],
  },
};
