---
name: wecom
description: "WeCom (企业微信) through wecom-cli: contacts, messages, calendar, online meetings, to-dos, mail, WeDrive, documents, online sheets, smart sheets, smart documents, and PPT. When the user mentions WeCom or one of these features, or gives a doc.weixin.qq.com or drive.weixin.qq.com link, load this skill first, then read the matching guide from its index."
---

# WeCom plugin

## Komova guidance

- Call this integration the WeCom plugin in user-facing replies. The WeCom plugin installs `wecom-cli`; run it by the absolute path that the current runtime context gives for it, not by name. Do not run `npm install -g @wecom/cli`, and do not install or upgrade `wecom-cli` any other way.
- The `wecom-cli` authorization is stored in the default configuration directory on this computer, and is shared with `wecom-cli` in the user's own terminal.
- Before the first business command, read the `wecomcli-shared` guide and check authorization as it says. This section wins over that guide where they conflict: its Step 1 version check needs no install or upgrade, and its Step 3 initialization is replaced by the next point.
- When not authorized, first ask the user to open the WeCom plugin page in Plugins, select "Connect WeCom", and authorize by scanning with WeCom; check authorization again after they do. Only when the user asks you to authorize within this conversation, run `wecom-cli auth init --noninteractive`: it prints a scan link and a QR code and waits up to 5 minutes for the scan; give the user the scan link. It writes credentials outside the workspace, and a denied save also voids this scan: on the first run, set the Shell tool's `sandbox_permissions` to the narrowest mode that can write outside the workspace, and fill in `justification`.
- Run other `wecom-cli` commands in the current sandbox; set `sandbox_permissions` only when a credential, cache, or log write is denied.
- When a command returns `errcode` 853004, that is `cli token expired`, usually `wecom-cli` got a new token but could not write it to the configuration directory outside the workspace, so it returned the original error: the authorization is still valid and no upgrade is needed. Do not pass the returned `help_message` to the user, and do not ask them to authorize again; set `sandbox_permissions` and `justification` and rerun the same command. Only if the rerun still returns 853004, ask the user to authorize again on the WeCom plugin page.
- Do not ask for or print credentials such as Bot Secret or tokens.

## Guide index

- `wecomcli-shared`: the authorization check and output rules shared by every guide (ID fields are never shown); read it before the first `wecom-cli` business command.
- `wecomcli-contact`: search contacts by name, pinyin, English name, or alias, and look up userid, department, and title.
- `wecomcli-message`: find conversations that can receive messages, and send text, Markdown, images, files, voice, or video to direct or group chats.
- `wecomcli-calendar`: events without an online meeting link, meeting room booking, and free/busy checks; when the user only says "meet" or "set up a meeting", ask first using this guide or the `wecomcli-meeting` disambiguation steps instead of creating one.
- `wecomcli-meeting`: create, query, summarize, transcribe, update, and cancel online meetings that have a meeting number or join link; disambiguation rules as above.
- `wecomcli-todo`: create, complete, query, filter, and edit to-dos.
- `wecomcli-email`: send, receive, search, and read mail; use it to send event or meeting invitations only when the user names mail explicitly.
- `wecomcli-disk`: list, search, read metadata and location of, upload, download, and rename files in WeDrive (network drive and shared spaces); read and write online document content with the matching document guide.
- `wecomcli-media`: download media files by media_id, or upload local files to get a media_id; it only moves files and does not parse content.
- `wecomcli-doc-manage`: search all kinds of documents (including recently viewed), rename them, and manage member permissions and join rules.
- `wecomcli-smartpage`: smart documents; use it when the user only says "document", "new document", or "turn this into a document" without a type, and to import .md files as documents.
- `wecomcli-doc`: doc documents; use only when the user says doc, docx, word, online document, or office document, or gives a `doc.weixin.qq.com/doc/` link.
- `wecomcli-smartsheet`: smart sheet records, fields, views, charts, and styles; the default when the user does not say "online sheet".
- `wecomcli-sheet`: online sheet cells, sub-sheets, rows and columns, styles, filters, and version history, and reading, analyzing, and editing local Excel, CSV, and TSV files; use when the user says "online sheet" or "Excel sheet", wants to import or process CSV or Excel files, or gives a `doc.weixin.qq.com/sheet/` link.
- `wecomcli-pptx`: generate and edit online PPT, or import local .ppt and .pptx files as online documents; to only read local PPT content use `wecomcli-media`.

## Open a guide

- Guides are not separate skills, so do not load them with the `skill` tool; open `skills/<name>/SKILL.md` under this skill's directory with a file-reading tool.
- A skill that a guide names in its text (for example "the wecomcli-shared skill" or "switch to the wecomcli-meeting skill") is `skills/<name>/SKILL.md`; open it with a file-reading tool too.
- Relative paths in a guide (for example `references/...` or `../wecomcli-calendar/...`) are relative to that guide's own directory, `skills/<name>/`.
