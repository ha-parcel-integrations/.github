const test = require("node:test");
const assert = require("node:assert");
const { defuse, groundedFindings, maintainerJoined, readStream, render, sectionOf, skipReason } = require("../.github/scripts/pr_review.js");

const DOCUMENT = `# Parcel contract

## 2. Fields

### \`delivered\`

A delivered signal from the carrier **wins** over a pickup-point status,
even when both are present.
`;

const finding = (overrides = {}) => ({
  file: "custom_components/x/parcels.py",
  line: 3,
  document: "PARCEL_CONTRACT.md",
  rule: "A delivered signal from the carrier wins over a pickup-point status, even when both are present.",
  problem: "The change checks the pickup status first.",
  ...overrides,
});

const ground = (item) => groundedFindings([item], { "PARCEL_CONTRACT.md": DOCUMENT }, ["custom_components/x/parcels.py"]);

test("a quote is matched across line breaks and emphasis", () => {
  assert.strictEqual(sectionOf(DOCUMENT, finding().rule), "`delivered`");
});

test("a finding needs a real rule, a changed file and plain text", () => {
  assert.strictEqual(ground(finding()).kept.length, 1);
  assert.strictEqual(ground(finding({ file: "" })).kept.length, 1);
  assert.strictEqual(ground(finding({ rule: "Every parcel must be sorted by its barcode." })).kept.length, 0);
  assert.strictEqual(ground(finding({ rule: "delivered" })).kept.length, 0);
  assert.strictEqual(ground(finding({ document: "AGENTS.md" })).kept.length, 0);
  assert.strictEqual(ground(finding({ file: "other.py" })).kept.length, 0);
  assert.strictEqual(ground(finding({ problem: "See https://example.com" })).kept.length, 0);
});

test("posted text cannot ping, reference an issue or open markup", () => {
  assert.strictEqual(defuse("@someone #12 <img src=x> a < b"), "@​someone #​12 <​img src=x> a < b");
});

const rendered = (findings) =>
  render({
    documents: ["CONVENTIONS.md", "PARCEL_CONTRACT.md"],
    findings,
    sha: "abcdef1234",
    repository: "o/r",
    baseRef: "main",
    unread: ["icon.png"],
  });

test("the comment records the commit it checked", () => {
  const body = rendered([]);
  assert.ok(body.startsWith("<!-- suite-pr-review sha=abcdef1234 -->"));
  assert.match(body, /`icon\.png`/);
});

test("the checklist names every attached document with its result", () => {
  const body = rendered([{ ...finding(), section: "`delivered`" }]);
  assert.match(body, /✅ \[CONVENTIONS\.md\]\(.+\): no conflicts found/);
  assert.match(body, /⚠️ \[PARCEL_CONTRACT\.md\]\(.+\): 1 finding\n/);
  assert.doesNotMatch(body, /(AGENTS|CLAUDE)\.md/);
});

test("bots, drafts and release pull requests are skipped", () => {
  const repo = { full_name: "o/r", private: false };
  const pull = { state: "open", draft: false, user: { type: "User" }, base: { repo }, head: { ref: "fix", repo: { full_name: "fork/r" } } };
  assert.strictEqual(skipReason(pull, false), null);
  assert.ok(skipReason({ ...pull, draft: true }, false));
  assert.ok(skipReason({ ...pull, user: { type: "Bot" } }, true));
  assert.ok(skipReason({ ...pull, head: { ref: "automation/release", repo } }, true));
  assert.ok(skipReason({ ...pull, base: { repo: { ...repo, private: true } } }, true));
});

test("a maintainer's comment or review is recognised by login", () => {
  assert.ok(maintainerJoined([{ user: { login: "peter-mdf" }, author_association: "CONTRIBUTOR" }]));
  assert.ok(!maintainerJoined([{ user: { login: "someone" } }, { user: null }]));
});

test("the stream is reassembled across chunk boundaries", async () => {
  const events = [
    { type: "message_start", message: { usage: { input_tokens: 5 } } },
    { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "x" } },
    { type: "content_block_delta", delta: { type: "text_delta", text: '{"findings":' } },
    { type: "content_block_delta", delta: { type: "text_delta", text: "[]}" } },
    { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 7 } },
  ];
  const wire = Buffer.from(events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""));
  const body = [wire.subarray(0, 40), wire.subarray(40, 41), wire.subarray(41)];
  const result = await readStream({ body });
  assert.deepStrictEqual(result, { text: '{"findings":[]}', stopReason: "end_turn", usage: { input_tokens: 5, output_tokens: 7 } });
});
