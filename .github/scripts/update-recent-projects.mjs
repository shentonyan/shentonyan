import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const USERNAME = process.env.PROFILE_USERNAME || "shentonyan";
const README_URL = new URL("../../README.md", import.meta.url);
const START_MARKER = "<!-- recent-projects:start -->";
const END_MARKER = "<!-- recent-projects:end -->";
const EXCLUDED_REPOSITORIES = new Set([USERNAME, `${USERNAME}.github.io`]);

function escapeMarkdown(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/([\\`*_[\]])/g, "\\$1");
}

function repositoryDescription(repository) {
  return (repository.description || "")
    .replace(/\s*[·|]\s*Built with Manus\.?\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function liveDemoUrl(homepage) {
  if (!homepage) return "";
  try {
    const url = new URL(homepage);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    const destination = url.href.replaceAll("(", "%28").replaceAll(")", "%29");
    return `[Project site](${destination})`;
  } catch {
    return "";
  }
}

export function renderRecentProjects(repositories, limit = 6) {
  return repositories
    .filter(
      (repository) =>
        !repository.private &&
        !repository.fork &&
        !repository.archived &&
        !EXCLUDED_REPOSITORIES.has(repository.name),
    )
    .sort(
      (left, right) =>
        new Date(right.pushed_at).getTime() - new Date(left.pushed_at).getTime(),
    )
    .slice(0, limit)
    .map((repository) => {
      const name = escapeMarkdown(repository.name);
      const project = `[${name}](https://github.com/${USERNAME}/${repository.name})`;
      const metadata = [repository.language, repository.pushed_at.slice(0, 10)]
        .filter(Boolean).map(escapeMarkdown).join(" · ");
      const details = [escapeMarkdown(repositoryDescription(repository)), liveDemoUrl(repository.homepage)]
        .filter(Boolean).join(" · ");
      const heading = `- ${project} · ${metadata}`;
      return details ? `${heading}<br>\n  ${details}` : heading;
    })
    .join("\n");
}

export function updateReadme(readme, projects) {
  const start = readme.indexOf(START_MARKER);
  const end = readme.indexOf(END_MARKER);
  if (start === -1 || end === -1 || end < start) {
    throw new Error("Recent-project markers are missing from README.md");
  }
  return `${readme.slice(0, start + START_MARKER.length)}\n${projects}\n${readme.slice(end)}`;
}

async function main() {
  const response = await fetch(
    `https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=pushed`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": `${USERNAME}-profile-readme`,
        ...(process.env.GITHUB_TOKEN
          ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
          : {}),
      },
    },
  );
  if (!response.ok) {
    throw new Error(`GitHub API returned ${response.status}: ${await response.text()}`);
  }

  const repositories = await response.json();
  const readme = await readFile(README_URL, "utf8");
  const updated = updateReadme(readme, renderRecentProjects(repositories));
  if (updated !== readme) await writeFile(README_URL, updated);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
