# Lessons, failure records and improvements

Write for a reader who has not seen the conversation. Keep each entry short.

## Lesson (lessons file or AGENTS.md)

```md
- <Rule in one sentence>: <reason, the symptom that taught it>.
```

Group lessons by topic (components, dev server, configuration, images, widgets,
motion). `Rule + reason` is the only format inside `.agents`: no dates, no
narrative. In a @samline/* repository the lesson goes in that repository's
`AGENTS.md` above the synced family block, never inside it; a lesson for two or
more packages is proposed to the maintainer for the family `AGENTS.md`. Outside
the family, a lesson that holds in two or more projects moves to this collection.

## Failure record (settled problems)

Failure records are working notes: keep them in `.local/` or the pull request,
never in `.agents` or a public file, because they carry narrative and dates.

```md
### <Short title>

- Symptom:
- Root cause:
- Evidence: <commit, log, issue>
- Status: fixed | reverted | open
- Rule: <what to do from now on>
```

Never re-apply a reverted change without reading why it was reverted.

## Improvement lifecycle

1. Hunch, written as a question.
2. Investigation in the repository (graph, history, logs).
3. Written proposal with the metric it should move.
4. Adversarial review: try to refute it.
5. Owner decision.
6. Local proof.
7. Verification on the deployed target.
8. Update the contract in place (rewrite the rule, delete the one it replaces).
   The result of the work goes in the pull request, not in memory.

## Upstream findings

For a defect in a dependency, write `.local/upstream/<package>.md`: installed
version, sanitized reproduction, expected and actual behavior, defect or
preference, issue link and state. Check current releases and existing issues
first. Post it only when the user asks.

## What never goes in memory

Chat histories, session diaries, test counts, run ledgers and "last verified"
stamps. Results go in the commit or pull request description.
