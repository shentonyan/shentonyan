import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { renderDirectory } from "./project-directory.mjs";
import { listPublicPages } from "./profile-overview.mjs";

const USERNAME = process.env.PROFILE_USERNAME || "shentonyan";
const ROOT = new URL("../../", import.meta.url);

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

// Featured research is curated by hand. Only the public directory is generated.
export async function refreshDirectory(request = getJson, root = ROOT) {
  const repositories = await listPublicPages(`/users/${USERNAME}/repos?sort=full_name`, request);
  await writeFile(new URL("PROJECTS.md", root), renderDirectory(USERNAME, repositories));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await refreshDirectory();
}
