const test = require("node:test");
const assert = require("node:assert");
const { changesSinceRelease } = require("../.github/scripts/release_manager.js");

const context = { repo: { owner: "o", repo: "r" } };

const changeFor = async (message) => {
  const commits = [{ commit: { message }, author: null }];
  const github = { rest: { repos: { compareCommits: async () => ({ data: { total_commits: 1, commits } }) } } };
  return (await changesSinceRelease(github, context, "1.0.0", "main"))[0];
};

for (const [name, message, issues, description] of [
  ["one issue", "fix: a thing (#12)", ["12"], "a thing (#12)"],
  ["several issues in one pair of brackets", "fix: a thing (#85, #128)", ["85", "128"], "a thing (#85, #128)"],
  ["several pairs of brackets", "fix: a thing (#85) (#128)", ["85", "128"], "a thing (#85) (#128)"],
  ["no issue", "fix: a thing (amazon.nl)", [], "a thing (amazon.nl)"],
  ["an issue in the body only", "fix: a thing (#85, #128)\n\nRefs #128, #129", ["85", "128", "129"], "a thing (#85, #128) (#129)"],
]) {
  test(`issue references: ${name}`, async () => {
    const change = await changeFor(message);

    assert.deepStrictEqual(change.issues, issues);
    assert.strictEqual(change.description, description);
  });
}
