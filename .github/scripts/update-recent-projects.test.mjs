import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { renderDirectory } from "./project-directory.mjs";
import { refreshDirectory } from "./update-recent-projects.mjs";
import { loadOverview, languageBreakdown, renderOverview, renderProjects } from "./profile-overview.mjs";

test("merges curated and recent projects into one illustrated list", () => {
  const repo = (name, description, overrides = {}) => ({
    name, description, language: "Python", pushed_at: "2026-12-01", ...overrides,
  });
  const output = renderProjects("user", [
    repo("auction-gan-lab", "Duplicate text", { language: "JavaScript" }),
    repo("an-example", 'Read <examples> & learn. Second sentence.'),
    repo("new-lang", "Explore.", { language: "Lean" }),
    repo("a-fork", "Invisible.", { fork: true }),
    repo("archived", "Invisible.", { archived: true }),
    repo("private", "Invisible.", { private: true }),
    repo("user", "Profile."),
  ]);
  assert.equal(output.match(/<p>/g).length, 3);
  assert.match(output, /javascript\.svg" alt="JavaScript".+BidLab/);
  assert.match(output, /Read &lt;examples&gt; &amp; learn\./);
  assert.match(output, /code\.svg" alt="Lean"/);
  assert.doesNotMatch(output, /Duplicate text|Second sentence|Invisible|stargazers|Profile\./);
});

test("counts stars across all public pages and ranks language bytes from non-forks only", async () => {
  const forks = Array.from({ length: 99 }, (_, n) => ({
    name: `fork-${n}`, fork: true, stargazers_count: 1,
  }));
  const original = { name: "pol2-laya-studio", full_name: "user/pol2-laya-studio", language: "Python", stargazers_count: 2 };
  const data = await loadOverview("user", async url => {
    if (url.startsWith("/users/user/starred?")) return [{ private: false }, { private: true }];
    if (url.endsWith("page=1")) return [...forks, { private: true, stargazers_count: 40 }];
    if (url.endsWith("page=2")) return [original];
    assert.equal(url, "/repos/user/pol2-laya-studio/languages");
    return { Python: 600, JavaScript: 400 };
  });
  const breakdown = languageBreakdown(data.languageBytes);
  assert.deepEqual(breakdown, [{ name: "Python", share: 0.6 }, { name: "JavaScript", share: 0.4 }]);
  const output = renderOverview("user", data.repositories, breakdown, data.starredCount);
  assert.match(output, /\*\*1\*\* public repos starred by me/);
  assert.match(output, /101 stars received/);
  assert.match(output, /100 public repositories/);
  assert.match(renderProjects("user", data.repositories), /alt="Python".*PoL2 Laya Studio/);
  assert.match(output, /Python 60.0%/);
});

test("directory groups originals, forks and archives, and only lists confirmed public repositories", () => {
  const repo = (name, attrs = {}) => ({ name, private: false, topics: ["portfolio-market-design"], ...attrs });
  const md = renderDirectory("user", [
    repo("bid"), repo("forked", { fork: true }), repo("retired", { archived: true }),
    repo("new", { topics: [] }), repo("sensitive", { private: true }), { name: "unknown" },
  ]);
  assert.match(md, /4 public repositories/);
  assert.match(md, /Market design[\s\S]*\[bid\]/);
  assert.match(md, /Forks \(1\)[\s\S]*\[forked\]/);
  assert.match(md, /Awaiting a topic[\s\S]*\[new\]/);
  assert.match(md, /Archived[\s\S]*\[retired\]/);
  assert.doesNotMatch(md, /sensitive|unknown/);
});

test("the daily refresh writes only PROJECTS.md and leaves the curated profile intact", async t => {
  const dir = await mkdtemp(join(tmpdir(), "profile-directory-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const readme = join(dir, "README.md");
  const original = "# Selected research\n";
  await writeFile(readme, original);
  const request = async path => {
    assert.match(path, /^\/users\/[^/]+\/repos\?/);
    return [{ name: "public-project", private: false }, { name: "private-project", private: true }];
  };
  await refreshDirectory(request, pathToFileURL(dir + sep));
  assert.deepEqual((await readdir(dir)).sort(), ["PROJECTS.md", "README.md"]);
  assert.equal(await readFile(readme, "utf8"), original);
  const directory = await readFile(join(dir, "PROJECTS.md"), "utf8");
  assert.match(directory, /public-project/);
  assert.doesNotMatch(directory, /private-project/);
});
