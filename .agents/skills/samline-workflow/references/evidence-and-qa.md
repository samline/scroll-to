# Evidence, QA and debugging

## Evidence bar

| Change                         | Minimum evidence                                               |
| ------------------------------ | -------------------------------------------------------------- |
| Copy or content                | Rendered page checked in the browser                           |
| UI or layout                   | Narrow and wide widths, breakpoint boundaries, keyboard, no-JS |
| Behavior                       | A test that failed before the fix and passes after it          |
| Integration with a provider    | A real call in the agreed environment, not only a mock         |
| Auth, permissions, money, data | Every surface audited (web, API, jobs), plus the user's review |
| Dependency or tooling          | Fresh install from the lockfile and the full check script      |

Gate by impact, not by branch name.

## Verify in order

1. Reproduce the original problem.
2. Fix, then verify locally.
3. Verify on the deployed target when the change depends on it, and say which
   environment each result comes from.

Test names say action, condition and expectation:
`test_<action>_<condition>_<expectation>` or `it('<does> when <condition>')`.

## Debugging triage

- Find the live consumer before editing configuration or code.
- Use discriminating checks: one mechanism must explain every observation.
  Write down what would refute a hypothesis before acting on it.
- Separate handled from unhandled errors; keep a baseline of known errors so new
  ones stand out.
- Do not suppress health signals to make a dashboard quiet. Add defensive checks
  and logging; escalate a repeated failure.
- Read-only inventories and scripts first. Do not leave scratch scripts in the
  repository.
- Never print secrets or key material while debugging. JSON, `.env` and shell
  quoting are separate layers: check how a value is serialized before concluding
  a credential is revoked.

## External contracts

- An adapter wraps an external API whose contract you cannot change: never
  rename its fields, document its quirks next to the adapter.
- Read semantics do not imply transport (a "list" may be a POST).
- Do not retry non-idempotent or expensive operations automatically.
- Never point local development at production services.

## Phase-gated campaigns

For upgrades, migrations or risky refactors:

1. Freeze the external contract and record a parity baseline.
2. Split into phases, each with a gate (checks that must pass) and a written
   rollback.
3. Choose one fix per problem with the owner's decision; do not stack fixes.
4. Production data is changed only by its owner.
