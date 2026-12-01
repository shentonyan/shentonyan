const projects = [
  ["auction-gan-lab", "BidLab", "Interactive first- and second-price auctions", "https://shentonyan.github.io/auction-gan-lab/"],
  ["sealed-bid-award-erc", "Sealed-bid Award ERC", "Draft Ethereum standard for agent task tenders"],
  ["veil-tender", "Veil Tender", "Confidential sealed-bid auctions for AI agents", "https://shentonyan.github.io/veil-tender/"],
  ["pol2-agent-ballot", "PoL2 Agent Ballot", "Sealed agent votes with a tally anyone can verify", "https://shentonyan.github.io/pol2-agent-ballot/"],
  ["pol2-laya-studio", "PoL2 Laya Studio", "A workbench for PoL2 experiments"],
  ["pol2-jev-honesty", "PoL2 Jev Honesty", "Honesty probes for typed decisions"],
  ["subq-decision-lab", "SubQ Decision Lab", "Accuracy, calibration and sensitivity to wording"],
  ["autoscientists", "Autoscientists", "An automated research workflow from idea to pull request"],
  ["dao-governance-replication", "DAO Governance Replication", "Replication of a study on DAO deliberation and voting"],
  ["reverse-engineer-a-paper", "Reverse-Engineer a Paper", "A bilingual, sentence-by-sentence guide to scientific writing", "https://shentonyan.github.io/reverse-engineer-a-paper/"],
  ["ExpoRide", "ExpoRide", "Travel time and pollution exposure on simulated Hong Kong delivery routes"],
];

const colors = {
  HTML: "#e34c26", Python: "#3572A5", TypeScript: "#3178c6", JavaScript: "#f1e05a",
  TeX: "#3D6117", "Jupyter Notebook": "#DA5B0B", CSS: "#663399", Solidity: "#AA6746",
  NetLogo: "#ff6375", R: "#198CE7", MATLAB: "#e16737",
};

async function listPublicPages(path, getJson) {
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
  const byName = new Map(repositories.map(repo => [repo.name, repo]));
  const featured = [];
  for (const [slug, title, description, demo] of projects) {
    const repo = byName.get(slug);
    if (!repo) continue;
    const url = `${base}/${slug}`;
    const demoLink = demo ? ` · [Demo](${demo})` : "";
    featured.push(`| **[${title}](${url})**<br>${description}${demoLink} | ${repo.language || "—"} | [${repo.stargazers_count}](${url}/stargazers) |`);
  }
  const languages = breakdown.map(({ name, share }) => `**${name}** ${(share * 100).toFixed(1)}%`).join(" · ");
  return [
    `[**${stars} stars received**](${base}?tab=repositories&sort=stargazers) across [**${repositories.length} public repositories**](${base}?tab=repositories) · [**${starredCount}** public repos starred by me](${base}?tab=stars)`,
    "### Most-used languages",
    ...(breakdown.length ? ['<img src="assets/language-share.svg" alt="Language distribution by code size" width="100%" height="12">', languages] : []),
    "<sub>Share of language bytes in my public, non-fork repositories, as counted by GitHub.</sub>",
    "## Featured repositories",
    ["| Project | Primary language | Stars |", "| --- | --- | ---: |", ...featured].join("\n"),
  ].join("\n\n");
}
