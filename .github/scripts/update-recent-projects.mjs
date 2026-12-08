import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { renderDirectory } from "./project-directory.mjs";
import { loadOverview, languageBreakdown, renderLanguageBar, renderOverview, renderProjects } from "./profile-overview.mjs";

const USERNAME = process.env.PROFILE_USERNAME || "shentonyan";
const README_URL = new URL("../../README.md", import.meta.url);
const LANGUAGE_BAR = new URL("../../assets/language-share.svg", import.meta.url);

export function updateReadme(readme, projects, section = "projects") {
  const startMarker = `<!-- ${section}:start -->`;
  const endMarker = `<!-- ${section}:end -->`;
  const start = readme.indexOf(startMarker);
  const end = readme.indexOf(endMarker);
  if (start === -1 || end === -1 || end < start) {
    throw new Error(`${section} markers are missing from README.md`);
  }
  return `${readme.slice(0, start + startMarker.length)}\n${projects}\n${readme.slice(end)}`;
}

async function getJson(path) {
  const response = await fetch(
    `https://api.github.com${path}`,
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

  return response.json();
}

export async function refreshProfile(request = getJson) {
  const { repositories, languageBytes, starredCount } = await loadOverview(USERNAME, request);
  const breakdown = languageBreakdown(languageBytes);
  const readme = await readFile(README_URL, "utf8");
  const overview = updateReadme(readme, renderOverview(USERNAME, repositories, breakdown, starredCount), "github-overview");
  const updated = updateReadme(overview, renderProjects(USERNAME, repositories));
  await writeFile(new URL("../../PROJECTS.md", import.meta.url), renderDirectory(USERNAME, repositories));
  await writeFile(LANGUAGE_BAR, renderLanguageBar(breakdown));
  if (updated !== readme) await writeFile(README_URL, updated);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await refreshProfile();
}
