# One source for agent files

Every agent tool reads the same instructions, skills and subagents, so no tool
sees a rule or skill that another misses. `.agents/` owns the real files; each
tool's folder holds only relative symlinks and that tool's local settings.

## Layout

```text
AGENTS.md                     project entry point (Codex and others read it natively)
CLAUDE.md                     one line: @AGENTS.md
.agents/
  README.md                   index: where each kind of knowledge goes
  AGENTS.md, memory/, lessons.md, todos.md
  skills/<name>/SKILL.md      every skill, flat (tools only look one level deep)
  claude/<agent>.md           Claude Code subagents
  codex/config.toml           Codex configuration
  codex/agents/<agent>.toml   Codex roles
skills-lock.json              provenance and hashes of installed skills
.claude/
  skills -> ../.agents/skills       symlink
  agents -> ../.agents/claude       symlink
  settings.local.json, launch.json  local only, never committed
.codex/
  config.toml -> ../.agents/codex/config.toml
  agents -> ../.agents/codex/agents
```

Another tool follows the same pattern: its entry file is a pointer to
`AGENTS.md` (an import or a one-line include), and its skills or agents folder is
a relative symlink into `.agents/`. If a tool cannot follow symlinks, generate
its copy from `.agents/` with a script and never edit the copy by hand.

## Rules

- Write and edit only inside `.agents/` and `AGENTS.md`. A real file inside
  `.claude/`, `.codex/` or another tool folder is a fork: one tool reads it and
  the others never do.
- Symlinks are relative (`../.agents/skills`) and tracked in Git, so they work
  in every clone and machine.
- When an installer writes real folders into a tool folder (some create
  `.claude/skills/<name>` per skill), move the content into `.agents/skills/`,
  then replace the folder with a link. If both copies differ, merge first: never
  delete the only copy of a local edit.
- Settings that hold personal paths, permissions or machine state
  (`settings.local.json`, `launch.json`) stay local and ignored.
- Personal global files (`~/.claude/CLAUDE.md`, global skills) are never copied
  into a repository; the project carries its own rules in `.agents/`.

## Check

```sh
# Real files under tool folders, other than local settings, mean a fork.
find .claude .codex -not -type d -not -type l \
  -not -name settings.local.json -not -name launch.json 2>/dev/null

# Every link must resolve into .agents.
find .claude .codex -type l -exec sh -c 'printf "%s -> %s\n" "$1" "$(readlink "$1")"' _ {} \; 2>/dev/null
```

The first command prints nothing in a correct project. `npx @samline/skills check`
also warns when `.claude/skills` holds real copies.
