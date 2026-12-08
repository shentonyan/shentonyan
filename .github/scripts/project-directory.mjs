const areas = [
  ["portfolio-transport", "Low-altitude economics and transport · 低空经济与交通物流"],
  ["portfolio-market-design", "Market design and operations research · 市场设计与运筹"],
  ["portfolio-ai-governance", "PoL2 and agent governance · PoL2 与智能体治理"],
  ["portfolio-research-tools", "Research methods and formal verification · 研究方法与形式化验证"],
  ["portfolio-applications", "Applications and coursework · 应用与课程"],
  ["portfolio-knowledge", "Personal sites and collections · 个人站点与资料"],
  ["portfolio-references", "Open-source references · 开源参考"],
];

export function renderDirectory(username, repositories) {
  const publicRepos = repositories
    .filter(repo => repo.private === false && (!repo.visibility || repo.visibility === "public"))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  const groups = new Map(areas.map(([topic]) => [topic, []]));
  const unfiled = [], archived = [];
  for (const repo of publicRepos) {
    if (repo.archived) {
      archived.push(repo);
      continue;
    }
    const area = areas.find(([topic]) => repo.topics?.includes(topic));
    (area ? groups.get(area[0]) : unfiled).push(repo);
  }
  const link = repo => `[${repo.name}](https://github.com/${username}/${encodeURIComponent(repo.name)})`;
  const list = repos => repos.map(repo => "- " + link(repo)).join("\n");
  const lines = [
    "# Project directory · 项目目录",
    `${publicRepos.length} public repositories. The topic links show the matching repositories you can access on GitHub.`,
    "新增仓库时，在仓库的 About → Topics 中添加下列一个方向标签。公开项目会在下次每日更新时归入对应栏目。",
  ];
  for (const [topic, title] of areas) {
    const group = groups.get(topic);
    if (!group.length) continue;
    const url = "https://github.com/search?" + new URLSearchParams({q: `user:${username} topic:${topic} fork:true`, type: "repositories"});
    lines.push("## " + title, "`" + topic + "` · [Browse by topic ↗](" + url + ")");
    const originals = group.filter(repo => !repo.fork);
    const forks = group.filter(repo => repo.fork);
    if (originals.length) lines.push(list(originals));
    if (forks.length) lines.push(`<details>\n<summary>Forks (${forks.length})</summary>\n\n${list(forks)}\n\n</details>`);
  }
  if (unfiled.length) lines.push("## Awaiting a topic · 待分类", list(unfiled));
  if (archived.length) lines.push("## Archived · 已归档", list(archived));
  return lines.join("\n\n") + "\n";
}
