---
name: tencent-meeting
description: "Tencent Meeting (腾讯会议) through tmeet: create and query meetings, manage invitees, recordings and transcripts, smart minutes and Yuanbao minutes, meeting reports, in-meeting controls, and event subscriptions. When the user mentions Tencent Meeting, a meeting number, or meeting recordings or minutes, load this skill first, then read the tmeet-skill guide."
---

# Tencent Meeting plugin

## Komova guidance

- Call this integration the Tencent Meeting plugin in user-facing replies. The Tencent Meeting plugin installs `tmeet`; run it by the absolute path that the current runtime context gives for it, not by name. Do not run `npm install -g @tencentcloud/tmeet`, and do not install or upgrade `tmeet` any other way. `_notice.update` in command output is the CLI's upgrade hint: do not run `tmeet update run` or `tmeet update set` because of it, and do not pass it on to the user.
- The `tmeet` sign-in is stored in the default configuration directory on this computer, and is shared with `tmeet` in the user's own terminal. Do not run `tmeet auth logout` unless the user asks.
- Before the first `tmeet` business command, read the `tmeet-skill` guide. This section wins over that guide where they conflict: skip the install check in its installation and initialization section, and skip its requirement to run `scripts/agent_init.py`; Komova does not provide that script, and `tmeet` does not depend on it.
- When a command says you are not signed in or must sign in again (for example `user config is empty`, `user identity expired`, or `refresh token failed`), first ask the user to open the Tencent Meeting plugin page in Plugins, select "Connect Tencent Meeting", and finish authorization; if the page still shows connected and has no such button, ask the user to select "Sign out" first, then "Connect Tencent Meeting". Continue after they do. Only when the user asks you to sign in within this conversation, run `tmeet auth login --no-browser`: it prints the authorization link, then waits up to 5 minutes; give the user the whole link. It writes sign-in credentials outside the workspace, and a denied save also voids this authorization: on the first run, set the Shell tool's `sandbox_permissions` to the narrowest mode that can write outside the workspace, and fill in `justification`.
- Run other `tmeet` commands in the current sandbox; set `sandbox_permissions` only when a credential, lock, or log write is denied.
- Do not ask for or print credentials such as AccessToken or RefreshToken.

## Guide index

- `tmeet-skill`: usage notes for the official Tencent Meeting CLI, covering all commands, how to choose query commands, safety rules, operations that need a second confirmation from the user, and common errors; read it before the first `tmeet` business command. Parameters and examples for meetings, recordings, reports, contacts, in-meeting controls, minutes, app information, events, and troubleshooting are in its `references/`.

## Open a guide

- Guides are not separate skills, so do not load them with the `skill` tool; open `skills/tmeet-skill/SKILL.md` under this skill's directory with a file-reading tool.
- Relative paths in a guide (for example `references/tmeet-meeting.md`) are relative to the guide's own directory, `skills/tmeet-skill/`.
