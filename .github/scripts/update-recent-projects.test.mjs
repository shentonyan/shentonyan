import assert from "node:assert/strict";
import test from "node:test";
import { renderRecentProjects, updateReadme } from "./update-recent-projects.mjs";
import { loadOverview, languageBreakdown, renderOverview } from "./profile-overview.mjs";

const repository = (name, pushed_at, overrides = {}) => ({
  name,
  pushed_at,
  description: `${name} description`,
  homepage: null,
  language: "TypeScript",
  stargazers_count: 0,
  private: false,
  fork: false,
  archived: false,
  ...overrides,
});

test("sorts eligible original repositories by latest push and limits the list", () => {
  const repositories = [
    repository("older", "2026-11-20T00:00:00Z"),
    repository("private", "2026-11-26T00:00:00Z", { private: true }),
    repository("fork", "2026-11-26T00:00:00Z", { fork: true }),
    repository("archived", "2026-11-26T00:00:00Z", { archived: true }),
    repository("shentonyan", "2026-11-26T00:00:00Z"),
    repository("shentonyan.github.io", "2026-11-26T00:00:00Z"),
    repository("newest", "2026-11-25T00:00:00Z"),
    repository("middle", "2026-11-24T00:00:00Z"),
    repository("seventh", "2026-11-23T00:00:00Z"),
  ];

  const rendered = renderRecentProjects(repositories, 3);

  assert.deepEqual(
    [...rendered.matchAll(/^- \[([^\]]+)\]/gm)].map((match) => match[1]),
    ["newest", "middle", "seventh"],
  );
  assert.doesNotMatch(rendered, /\/shentonyan\/(private|archived|shentonyan|fork|older)[),\]]/);
  assert.match(rendered, /TypeScript · 2026-11-25/);
  assert.equal(rendered.match(/^- /gm).length, 3);
});

test("renders descriptions, language names, and safe homepage links", () => {
  const rendered = renderRecentProjects([
    repository("demo", "2026-11-26T12:00:00Z", {
      description: "A <script>alert(1)</script> & [demo]. · Built with Manus",
      homepage: "https://example.com/demo_(test)",
      language: "Python",
    }),
  ]);

  assert.match(rendered, /A &lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; \\\[demo\\\]/);
  assert.doesNotMatch(rendered, /Built with Manus/);
  assert.ok(rendered.includes("[Project site](https://example.com/demo_%28test%29)"));
  assert.match(rendered, /Python · 2026-11-26/);
  assert.doesNotMatch(rendered, /shields\.io/);
  assert.doesNotMatch(rendered, /<script>/);
});

test("omits missing descriptions and languages and ignores an unsafe homepage", () => {
  const rendered = renderRecentProjects([
    repository("new-project", "2026-11-26T12:00:00Z", { description: null, language: null, homepage: "javascript:test" }),
    repository("finished", "2026-11-25T12:00:00Z", { description: "Finished。" }),
  ]);

  assert.equal(rendered.split("\n")[0], "- [new-project](https://github.com/shentonyan/new-project) · 2026-11-26 · [★ 0](https://github.com/shentonyan/new-project/stargazers)");
  assert.match(rendered, /Finished。/);
  assert.doesNotMatch(rendered, /Finished。\.|Finished\.\./);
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
  assert.match(output, /Python \| \[2\]\(https:\/\/github.com\/user\/pol2-laya-studio\/stargazers\)/);
  assert.match(output, /Python\*\* 60.0%/);
});

test("only replaces content inside the project markers", () => {
  const readme = "before\n<!-- recent-projects:start -->\nold\n<!-- recent-projects:end -->\nafter\n";
  const updated = updateReadme(readme, "new");

  assert.equal(
    updated,
    "before\n<!-- recent-projects:start -->\nnew\n<!-- recent-projects:end -->\nafter\n",
  );
  assert.throws(() => updateReadme("without markers", "new"), /markers are missing/);
});
