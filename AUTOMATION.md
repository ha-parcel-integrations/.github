# Carrier automation

Every `ha-<carrier>` integration calls two reusable workflows from this
repository at `@main`. The carrier repositories hold only a small caller and
`.github/suite.json`; the steps, scripts and policy live here once.

| Workflow | Called by | Does |
|---|---|---|
| `carrier-validate.yml` | the carrier's `Validate` | HACS, hassfest, pytest with coverage, Ruff, translation structure, suite policy and commit subjects |
| `carrier-release.yml` | the carrier's `Release` | publishes a merged release PR, then proposes the next one |

Reusable workflows run in the caller's context, so HACS and hassfest validate
the carrier repository itself and its checks stay in its own Actions tab.

## How a release happens

Development is pushed directly to `main`. After a successful `Validate` run,
`Release` first publishes anything that is ready and then recalculates:
`feat:` proposes a minor and `fix:` a patch release, accumulated into one
`automation/release` PR. `chore:`, `refactor:`, `docs:`, `test:` and `ci:`
never propose a release.

Merge that PR when a release is wanted. Its own successful validation on `main`
then creates the no-`v` tag and the GitHub Release. Publishing runs before
preparing on purpose, so the new release is already the base when the next
version is calculated.

The release body is the merged PR's body, verbatim. Edit the PR body to add
credits or rewrite a summary before merging — that is the intended place for
the judgement a rule cannot make. Note that a later `feat:`/`fix:` push
regenerates the body, so edit it shortly before merging.

Merge the release PR with **squash**. A merge commit puts "Merge pull request
#N" on `main`, which is not the bump subject publishing looks for, and a rebase
merge breaks the link between the commit and its PR. Either way nothing is
published.

## Requirements per carrier repository

- `.github/suite.json` with `kind` and `domain`.
- `.github/workflows/validate.yml` and `.github/workflows/release.yml` callers.
- A `RELEASE_BOT_TOKEN` secret before the first live release: repository
  `Contents: read/write` and `Pull requests: read/write`, allowed to push
  `automation/*`. A GitHub App token is preferred. It exists so the generated
  PR triggers normal PR checks; tags and releases deliberately use the default
  token instead.

Run **Release** manually with `dry_run` enabled to see the calculated version
and notes without opening a PR.

## Pre-releases

There is no automated pre-release. The suite's `X.Y.ZbN` builds are made by
hand, and the automation stays out of their way: publishing only acts on a
merged `automation/release` PR, and the release manager skips pre-releases when
it looks for the base version.

## Carrier request follow-up

`carrier-request-followup.yml` runs in this repository when someone opens a
discussion in the carrier requests category. Claude reads the request next to
the docs site's supported carrier list and posts at most three follow-up
questions, plus a warning when the post exposes a tracking number or personal
details. It comments once, never on a maintainer's own request, and stays
silent when there is nothing to ask.

Run it manually with a discussion number and `dry-run` enabled to see the
comment in the run summary without posting it.

## Pull request review

`pr-review.yml` runs in this repository every hour and checks open pull requests
across the organization against `CONVENTIONS.md`, `PARCEL_CONTRACT.md` and the
repository's `AGENTS.md`. Claude reports only conflicts it can quote a written
rule for, and does not repeat what CI checks. The result is one comment per pull
request with a checklist of the documents it was checked against, rewritten when
new commits arrive. It never approves or blocks.

Bots, drafts, release pull requests and private repositories are skipped, and
so is a pull request a maintainer has already commented on or reviewed before the
app did; naming it in a manual run checks it anyway. The maintainers are listed
by login in `pr_review.js`. The
pull request is read through the API and nothing from it is executed, which is
why forks need no workflow of their own.

Run it manually with `dry-run` enabled to see the comment in the run summary
without posting it; name one pull request as `repository#number`, or leave the
field empty for every open one. The summary of this public repository is public.

Posting needs a GitHub App, so comments carry its name:

1. Create an app in the organization without a webhook, with repository
   permissions `Contents: read` and `Pull requests: read and write`, and install
   it on all repositories.
2. Add its client ID as the repository variable `PR_REVIEW_CLIENT_ID` and a
   private key as the secret `PR_REVIEW_PRIVATE_KEY`, both on this repository.
3. Set the repository variable `PR_REVIEW_POST` to `true` to start the schedule.
