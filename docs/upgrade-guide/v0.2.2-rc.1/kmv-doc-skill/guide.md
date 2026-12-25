---
kind: upgrade-guide
description: "Creator mode replaces its four skills with one `kmv-doc` skill, and the repository documentation skill becomes `kmv-doc-writing`."
---

# `kmv-doc` replaces the Creator mode skills

English | [中文](guide.zh.md)

## Change

Creator mode offered four skills from `@komova/kmv-agent-preset`: `cordis-plugin-development`, `editing-cordis-compositions`, `cordis-composition-reference`, and `agent-experience`. It now offers one skill, `kmv-doc`. Its former content is in files that `kmv-doc` reads on demand, under `skills/kmv-doc/references/` and `skills/kmv-doc/templates/` of that package. The old skill names no longer appear in the skill catalog, and loading one by name fails.

In a Komova source checkout, the documentation-writing skill `.agents/skills/kmv-doc` is now `.agents/skills/kmv-doc-writing`, named `kmv-doc-writing`.

This affects Creator mode users whose prompts, saved instructions, or own skills name an old skill, and compositions or scripts that read files at the old paths.

## Migration

1. Replace each old skill name in prompts, instructions, and skills with `kmv-doc`; for the source checkout documentation skill, use `kmv-doc-writing`.
2. Replace file paths under `@komova/kmv-agent-preset/skills/` as follows:

   | Old path | New path |
   |---|---|
   | `cordis-plugin-development/SKILL.md` | `kmv-doc/references/plugin-development.md` |
   | `cordis-plugin-development/references/<file>` | `kmv-doc/references/<file>` |
   | `cordis-plugin-development/templates/<name>/` | `kmv-doc/templates/<name>/` |
   | `editing-cordis-compositions/SKILL.md` | `kmv-doc/references/compositions.md` |
   | `cordis-composition-reference/SKILL.md` | `kmv-doc/references/composition-reference.md` |
   | `cordis-composition-reference/references/packages.md` | `kmv-doc/references/packages.md` |
   | `agent-experience/SKILL.md` | `kmv-doc/references/tool-design.md` |

3. A composition that sets `customSkillDirs` to the package's `skills` directory needs no change.
4. Rename or remove a skill named `kmv-doc` in a project's `.kmv/skills/` or `.agents/skills/`: project skills take precedence and would hide the packaged one. In a Komova source checkout, update the checkout to a revision that contains this change, which renames the repository skill.
5. Start a new Creator mode session with an installation or revision that contains this change, and confirm that the skill catalog lists `kmv-doc` and none of the four skills this package shipped before.
