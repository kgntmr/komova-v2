---
name: dingtalk
description: "DingTalk (钉钉) through dws: calendar and meeting rooms, to-dos, group chats and bots, contacts, documents, Drive, knowledge base, AI tables, mail, AI minutes, approvals, attendance, reports, whiteboards, AI search, and event listening. When the user mentions DingTalk or one of these features, or gives a DingTalk link such as alidocs.dingtalk.com, load this skill first, then read the matching guide from its index."
---

# DingTalk plugin

## Komova guidance

- Call this integration the DingTalk plugin in user-facing replies. The DingTalk plugin downloads `dws`; run it by the absolute path that the current runtime context gives for it, not by name. Do not install or upgrade `dws` with npm, the official install script, or `dws upgrade`, and do not run `dws skill setup` to add skills to the Agent directory.
- The `dws` sign-in is stored in `~/.dws` and the system keychain on this computer, and is shared with `dws` in the user's own terminal. Do not run `dws auth logout` unless the user asks.
- This section wins over the guides where they conflict.
- Check the sign-in state only with `dws auth status --readonly --format json`, also where a guide asks for `dws auth status`. A check without `--readonly` writes to `~/.dws`; when the file sandbox denies the write, it reports a signed-in account as signed out, so do not rely on it.
- Only when that check returns `authenticated: false`, or a command says clearly that the sign-in expired, ask the user to open the DingTalk plugin page in Plugins, select "Connect DingTalk", and finish authorization; continue after they do. Only when the user asks you to sign in within this conversation, run `dws auth login --no-browser`: it prints the authorization link on stderr, then waits up to 6 minutes; give the user the whole link. The authorization callback address is `127.0.0.1`, so the user must open the link in a browser on this computer. It writes credentials outside the workspace, and a denied save also voids this authorization: on the first run, set the Shell tool's `sandbox_permissions` to the narrowest mode that can write outside the workspace, and fill in `justification`.
- Run other `dws` commands in the current sandbox first. Every command that reads DingTalk data writes a lock file under `~/.dws`: when a command fails because it cannot open the lock file, or cannot write credentials, cache, or logs, the file sandbox denied the write. The account is not signed out, so do not ask the user to reconnect; set `sandbox_permissions` and `justification` and rerun the same command. After one such denial in this conversation, set them on the first run of later commands that read DingTalk data.
- When sign-in or a command says the organization has not enabled CLI data access, tell the user that an organization administrator must enable CLI access in the DingTalk developer console, or that they can request it from the administrator on the authorization page.
- Do not ask for or print credentials such as tokens, refresh tokens, or Client Secret.

## Guide index

- `dingtalk-shared`: global execution rules and navigation across products; read it first for general DingTalk requests, work that spans products, links whose type needs judging, or unclear product boundaries.
- `dingtalk-calendar`: events, meeting rooms, free/busy, and attendees; for starting and controlling video meetings see `dingtalk-misc`.
- `dingtalk-todo`: create, assign, complete, and query to-dos, including recurring to-dos.
- `dingtalk-chat`: send and search group chats and messages, create and manage groups, bots and webhooks, group files, and streamed AI cards.
- `dingtalk-contact`: exact contact lookup: details, departments, and titles by userId, and users by full phone number; to find a person by partial name see `dingtalk-aisearch`.
- `dingtalk-aisearch`: AI search: find people by meaning, and search across sources by topic or activity.
- `dingtalk-doc`: find, read, and write DingTalk online documents, blocks, comments, attachments, import and export, versions, templates, permissions, and sharing.
- `dingtalk-drive`: files in Drive and document spaces: search, recent documents, upload and download, move, rename, delete, permissions, and sync with local folders.
- `dingtalk-wiki`: knowledge bases and spaces: create, find, members, content organization, and activity.
- `dingtalk-aitable`: AI tables (multidimensional tables): tables, records and fields, views, filters, sorting and formulas, natural-language and SQL queries, import and export, dashboards and charts, and data sync.
- `dingtalk-mail`: send, receive, search, reply to, and forward DingTalk mail and attachments.
- `dingtalk-minutes`: AI minutes: summaries, transcripts, minute templates, action items, recordings, built-in mind maps, and sharing permissions; for standalone mind map files see `dingtalk-misc`.
- `dingtalk-event`: long-connection listening for events such as personal messages, approvals, call invitations, to-dos, events, minutes, AI tables, documents, and interactive cards, and sending third-party events for in-house enterprise apps.
- `dingtalk-aicard`: create, edit, and validate DingTalk AI card (A2UI) JSON offline.
- `dingtalk-tag`: create, query, edit, publish, and delete digital employees.
- `dingtalk-misc`: less common products: approvals, smart contracts, attendance, live streaming, DING messages, open platform, Agoal goals, reports, spreadsheets, whiteboards, standalone mind maps, skill market, organization brain, Markdown and HTML files, behavior authorization, multi-organization profiles, enterprise fitness, and AI voice calls.

## Open a guide

- Guides are not separate skills, so do not load them with the `skill` tool; open `guides/<name>/SKILL.md` under this skill's directory with a file-reading tool.
- A skill that a guide names in its text (for example "use dingtalk-misc" or "read dingtalk-shared first") is `guides/<name>/SKILL.md`; open it with a file-reading tool too.
- Relative paths in a guide (for example `references/...` or `../dingtalk-shared/SKILL.md`) are relative to that guide's own directory, `guides/<name>/`. Its scripts (for example `scripts/calendar_today_agenda.py`) are under that directory too; run them by their full path.
