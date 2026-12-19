const projects = [
  ["auction-gan-lab", "BidLab", "See how bids change when you switch auction rules."],
  ["continuous-curvature", "Continuous Curvature", "Explore where curvature jumps in rounded corners and letterforms."],
  ["ExpoRide", "ExpoRide", "Compare journey time and pollution exposure on simulated Hong Kong delivery routes."],
  ["pol2-agent-ballot", "PoL2 Agent Ballot", "Cast sealed votes and independently verify the tally."],
  ["reverse-engineer-a-paper", "Reverse-Engineer a Paper", "Explore how a scientific paper builds its argument, sentence by sentence."],
  ["sealed-bid-award-erc", "Sealed-bid Award ERC", "A draft Ethereum standard defines how agents award tasks by sealed bid."],
  ["veil-tender", "Veil Tender", "Run a task auction where agents keep their bids confidential."],
  ["subq-decision-lab", "SubQ Decision Lab", "Test how wording changes a model’s decisions and confidence."],
  ["autoscientists", "Autoscientists", "Follow a research idea through an automated workflow to a pull request."],
  ["dao-governance-replication", "DAO Governance Replication", "Reproduce a study of how DAOs deliberate and vote."],
  ["pol2-laya-studio", "PoL2 Laya Studio", "Run PoL2 governance experiments in a shared workbench."],
  ["pol2-jev-honesty", "PoL2 Jev Honesty", "Probe honesty in models that make typed decisions."],
  ["pol2-governance-compiler", "PoL2 Governance Compiler", "Turn governance documents into rules that can be checked."],
  ["agent-governance-lab", "Agent Governance Lab", "Run and audit experiments on agent governance."],
  ["cpi-research-dataset", "Cyber-Physical Internet Dataset", "Trace research on digital routing and physical freight back to its sources."],
];

const icons = new Map(Object.entries({ Python: "python", JavaScript: "javascript", HTML: "html5", Solidity: "solidity" }));

function escapeText(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderProjects(username, repositories) {
  const eligible = repositories.filter(repo => !repo.private && !repo.fork && !repo.archived &&
    repo.name !== username && repo.name !== `${username}.github.io`);
  const byName = new Map(eligible.map(repo => [repo.name, repo]));
  const entries = new Map(projects.map(([slug, title, text]) => [slug, { title, text }]));
  const recent = eligible.slice().sort((a, b) => Date.parse(b.pushed_at) - Date.parse(a.pushed_at)).slice(0, 6);
  for (const repo of recent) {
    const text = repo.description?.replace(/\s*[·|]\s*Built with Manus\.?\s*$/i, "").replace(/\s+/g, " ").trim();
    if (text && !entries.has(repo.name)) {
      const sentence = text.match(/^.*?[.!?。！？](?=\s|$)/u)?.[0] ?? text;
      entries.set(repo.name, { title: repo.name, text: sentence });
    }
  }
  const rows = [];
  for (const [slug, { title, text }] of entries) {
    const repo = byName.get(slug);
    if (!repo) continue;
    const language = escapeText(repo.language || "Unclassified");
    const icon = icons.get(repo.language) || "code";
    const url = `https://github.com/${username}/${encodeURIComponent(slug)}`;
    rows.push(`<p><a href="${url}"><img src="assets/languages/${icon}.svg" alt="${language}" title="${language}" align="middle" width="40" height="40"> &nbsp;<strong>${escapeText(title)}</strong></a> · ${escapeText(text)}</p>`);
  }
  return rows.join("\n\n");
}

const colors = {
  HTML: "#e34c26", Python: "#3572A5", TypeScript: "#3178c6", JavaScript: "#f1e05a",
  TeX: "#3D6117", "Jupyter Notebook": "#DA5B0B", CSS: "#663399", Solidity: "#AA6746",
  NetLogo: "#ff6375", R: "#198CE7", MATLAB: "#e16737",
};

export async function listPublicPages(path, getJson) {
  const records = [];
  const url = new URL(path, "https://api.github.com");
  url.searchParams.set("per_page", "100");
  for (let page = 1; ; page++) {
    url.searchParams.set("page", String(page));
    const rows = await getJson(url.pathname + url.search);
    records.push(...rows.filter(repo => !repo.private));
    if (rows.length < 100) break;
  }
  return records;
}

export async function loadOverview(username, getJson) {
  const repositories = await listPublicPages(`/users/${username}/repos?sort=full_name`, getJson);
  const starred = await listPublicPages(`/users/${username}/starred`, getJson);
  const languageBytes = new Map();
  for (const repo of repositories.filter(repo => !repo.fork)) {
    const counts = await getJson(`/repos/${repo.full_name}/languages`);
    for (const [name, bytes] of Object.entries(counts)) {
      languageBytes.set(name, (languageBytes.get(name) || 0) + bytes);
    }
  }
  return { repositories, languageBytes, starredCount: starred.length };
}

export function languageBreakdown(languageBytes) {
  const ranked = [...languageBytes].filter(([, bytes]) => bytes > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  const top = ranked.slice(0, 6);
  const other = ranked.slice(6).reduce((sum, [, bytes]) => sum + bytes, 0);
  if (other) top.push(["Other", other]);
  const total = top.reduce((sum, [, bytes]) => sum + bytes, 0);
  return top.map(([name, bytes]) => ({ name, share: bytes / total }));
}

export function renderLanguageBar(breakdown) {
  let x = 0;
  const segments = breakdown.map(({ name, share }) => {
    const start = x;
    x += share * 1000;
    return `  <rect x="${start.toFixed(3)}" width="${(x - start).toFixed(3)}" height="12" fill="${colors[name] || "#8390a1"}"/>`;
  });
  return ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 12" preserveAspectRatio="none">',
    ...segments, '</svg>', ''].join("\n");
}

export function renderOverview(username, repositories, breakdown, starredCount) {
  const base = `https://github.com/${username}`;
  const stars = repositories.reduce((n, repo) => n + repo.stargazers_count, 0);
  const languages = breakdown.map(({ name, share }) => `${escapeText(name)} ${(share * 100).toFixed(1)}%`).join(" · ");
  return [
    `[**${stars} stars received**](${base}?tab=repositories&sort=stargazers) across [**${repositories.length} public repositories**](${base}?tab=repositories) · [**${starredCount}** public repos starred by me](${base}?tab=stars)`,
    ...(breakdown.length ? ['<img src="assets/language-share.svg" alt="Language distribution by code size across public non-fork repositories" width="100%" height="8">', `<sub>Languages by code size · ${languages}</sub>`] : []),
  ].join("\n\n");
}
