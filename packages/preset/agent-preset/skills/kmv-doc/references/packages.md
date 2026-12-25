# Loadable Komova plugin packages

This file is GENERATED from workspace manifests (`scripts/gen-plugin-packages.ts`) and verified fresh by `pnpm run verify-plugin-packages` (part of `doc-sync`); do not edit it by hand.

Every package below exports a Cordis plugin that a bundle patch can name in a Loader row. `Config` marks packages whose row accepts a `config` mapping; read the mounted schema from `Config.listConfigs` through `cordis_inspect` (filter by `name`, then query the `entry` id) when available, otherwise from the package README. Packages under `experimental` are pre-stable.

## account

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-deepseek-chat-import` | yes | Import DeepSeek chat exports as stored Sessions in a chosen Workspace |
| `@komova/kmv-komova-account` | yes | Sign in to Komova and manage account credentials and notifications |
| `@komova/kmv-komova-auth` | no | DeepSeek request authentication (ctx.komovaAuth): choose between the API key and the account sign-in for one DeepSeek API request and release its headers |

## acp

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-acp` | yes | Automation-only Agent Client Protocol server for driving Komova agents over JSON-RPC stdio |

## api

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-api-gateway` | yes | Typert Remote Host dispatcher and Client API endpoint |
| `@komova/kmv-api-job-controller` | yes | Job Remote observation stream and the reference-counted client job-output service |
| `@komova/kmv-api-remote-access` | no | Method-level Remote access control for non-owner Peers and the per-Peer access snapshot |
| `@komova/kmv-api-remotes` | no | Remote BFF assembly for application-selected Host capabilities |
| `@komova/kmv-api-session-controller` | yes | Session Remote commands, cold reads, and live control transport |
| `@komova/kmv-api-settings-controller` | yes | Remote owner for the configuration surfaces over the settings-domain seams |
| `@komova/kmv-api-terminal-controller` | yes | Session-owned interactive terminals with shell discovery, screen recovery and typed Remote control |
| `@komova/kmv-api-workspace-controller` | yes | Workspace Remote commands and reconnect-safe state transport |
| `@komova/kmv-api-workspace-files` | yes | Workspace file service and Client resource provider: bounded reads, directory listing, and live metadata over the workspaceFiles Remote namespace, plus verified native desktop opening over desktopFiles |

## attachment

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-attachment-local` | yes | Private content-addressed KMV_HOME attachment storage |

## boot

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-config-editor` | no | Persist plugin configuration through profile patches and Loader reconciliation |
| `@komova/kmv-hmr` | yes | Coordinated module and profile configuration hot reload |
| `@komova/kmv-plugin-manager` | yes | Current-profile plugin and bundle management shared by kmv CLI, Web and agent tools |
| `@komova/kmv-plugin-market` | yes | Configured plugin market indexes for the Web Discover page and the plugin_market agent tool |
| `@komova/kmv-remote-config` | yes | Periodic remote configuration retrieval with persistent validated snapshots |

## browser-use

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-browser-use` | no | Exclusive named browser-use provider registration |

## bundle

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-acp-app` | no | The kmv ACP profile bundle: automation-only JSON-RPC stdio and process lifecycle over kmv-base |
| `@komova/kmv-headless` | yes | The kmv one-shot bundle: a direct core Agent/Session runner over kmv-base with no Host, HTTP, or browser layer |
| `@komova/kmv-sdk-app` | yes | The kmv SDK profile bundle: stdio JSON-RPC serving and process lifecycle over kmv-base |
| `@komova/kmv-web-app` | yes | The kmv browser-surface bundle: the web patch layer over kmv-base plus the runtime glue plugin (frontend dist serving, bash runtime variables, URL line) |

## client

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-client-config` | no | Types of browser-synced plugin configuration |
| `@komova/kmv-client-connection` | yes | Authenticated RPC transport and generation lifecycle |
| `@komova/kmv-client-file-upload` | no | Agent-scoped browser file upload, streaming intake, and staged receipt service |
| `@komova/kmv-client-hmr` | yes | Web client graph and rebuilt-bundle delivery over an authenticated Remote stream |
| `@komova/kmv-client-locale` | no | Locale plugin: Host-backed preference, extensible language catalog, browser fallback, and typed built-in dictionaries |
| `@komova/kmv-client-modules` | no | Client module system, dual-face: node half composes the __KMV_BOOT__ entry graph (incremental kmv.client scan, bundle route, index tap, webPlugins service); browser half is the lazy-CJS module table the vendored cordis Loader consumes as its internal seam |
| `@komova/kmv-client-product-analytics` | yes | Desktop product event collection and authenticated Host reporting |
| `@komova/kmv-client-remote-connection` | yes | QR login, private login links, and owner-approved browser pairing |
| `@komova/kmv-client-resources` | no | Unified client resource model: protocol-registered providers turn URL addresses into live values, consumed through the useResource global standard hook |
| `@komova/kmv-client-script-realm` | no | Direct-reference script environments and Cordis-owned provider registration |
| `@komova/kmv-client-script-realm-iframe` | no | Optional iframe ScriptRealm provider |
| `@komova/kmv-client-shortcuts` | yes | Application keyboard command registry and physical-key routing |
| `@komova/kmv-client-ui-account-notifications` | yes | Display account notifications and refresh localized content |
| `@komova/kmv-client-ui-action-cards` | no | Action cards below completed answers: the shared card frame, kind bodies and the layer that hides the answer blocks offering them |
| `@komova/kmv-client-ui-agent-preset` | no | Agent-preset surfaces: the default for later sessions, this session's seat, and the composition editor |
| `@komova/kmv-client-ui-agent-team` | no | Web shared task board for a subagent tree |
| `@komova/kmv-client-ui-approval` | no | Approval composer takeover over the scoped Remote Event waterfall |
| `@komova/kmv-client-ui-attachment` | no | Dynamic attachment presentation plugin for conversation input, message-image, and trajectory image slots |
| `@komova/kmv-client-ui-brand-official` | no | Official Komova sidebar brand artwork |
| `@komova/kmv-client-ui-chat` | no | Chat Conversation target, node definitions, renderers, and details surface |
| `@komova/kmv-client-ui-code-viewer` | no | Read-only CodeMirror code viewer: provider of the `code.viewer` Component Factory with syntax highlighting, search, and copy |
| `@komova/kmv-client-ui-commands` | no | Client command surface: global directory cache, '/' source, three command UI kinds, popupSelect registry |
| `@komova/kmv-client-ui-connector-account` | no | Connector account surfaces: the Host registry CLI app plugins and MCP connectors register their accounts with, and the Plugins page section, title tag, activation prompt, and notices it serves over one Remote |
| `@komova/kmv-client-ui-context-menu` | yes | Typed, plugin-extensible context menus with captured targets and shared Web presentation |
| `@komova/kmv-client-ui-conversation` | no | Target-neutral Conversation assembly, shell, composer, queue, and view navigation |
| `@komova/kmv-client-ui-creation-recommendations` | no | Body of the personalized page card: location choice, creation progress, Undo and Restore |
| `@komova/kmv-client-ui-deliverables` | no | Changed-files card with per-file comparison tabs, delivery cards, and clickable final-response file references for Web |
| `@komova/kmv-client-ui-device-info` | no | On-demand browser device information from User-Agent and browser APIs |
| `@komova/kmv-client-ui-directory-picker-browse` | no | In-app directory browsing surface: provider of the `directory.browser.web` Component Factory, rendering the host's listing and creation primitives |
| `@komova/kmv-client-ui-directory-picker-native` | no | Native directory-picker surface: provider of the `directory.browser.native` Component Factory, a renderless driver of the local Desktop or Host OS chooser |
| `@komova/kmv-client-ui-dockkit` | no | Docking layout kit: split-tree engine with invertible operations, and the React components that render and drive it (zero cordis) |
| `@komova/kmv-client-ui-entry-customization` | no | Customize plugin entries in the left sidebar, conversation views, and right sidebar, and quickly create new plugins. |
| `@komova/kmv-client-ui-file-actions` | no | Original-file saving and image clipboard actions for Web and Desktop |
| `@komova/kmv-client-ui-file-drag` | no | Application-owned file drag transfers and localized failure feedback |
| `@komova/kmv-client-ui-goal` | no | Session goal surface: GoalBar docked above the composer, read from the goal session projection |
| `@komova/kmv-client-ui-input-trigger` | no | Input trigger pipeline: '/' and '@' detection, candidate menu, pick routing to registered sources |
| `@komova/kmv-client-ui-jobs` | no | Session panel background-job list with on-demand streaming record panels |
| `@komova/kmv-client-ui-layout` | no | Shell plugin: three-column AppFrame with drag handles, ctx.layout viewing-state service (navigation + panels) |
| `@komova/kmv-client-ui-message-feedback` | no | The Web feedback surface: per-message Like/Dislike in the assistant-message action strip and the feedback dialog behind both ratings and /feedback, backed by the messageFeedback and sessionFeedback Host Remotes |
| `@komova/kmv-client-ui-model-selection` | no | Model selection over the shared model catalog, Session projection, and session.selectModel |
| `@komova/kmv-client-ui-open-in-app` | no | Session application submenus and native opening controls for directories and previewed files |
| `@komova/kmv-client-ui-permission-presets` | no | Permission surfaces: a new-session default in General settings and a current-session /permission popup over the permissions projection |
| `@komova/kmv-client-ui-plan` | no | Plan mode controls, persistent transcript plan cards, and sidebar Markdown previews |
| `@komova/kmv-client-ui-plugin-manager` | yes | Plugin management for the kmv web client: the sidebar Plugins panel installs, enables, disables, retries, and composes installed plugin packages |
| `@komova/kmv-client-ui-plugin-market` | no | Discover tab of the kmv web Plugins page: browse configured plugin market indexes and install their bundles |
| `@komova/kmv-client-ui-plugin-recommendations` | no | Official plugin card body with catalog text and enabling |
| `@komova/kmv-client-ui-primitives` | no | Pure React atoms for the kmv web UI: controls, icons, markdown, and JSON inspectors (zero cordis) |
| `@komova/kmv-client-ui-react` | no | React, React DOM, and TanStack Virtual, provided to the browser module table by one replaceable row |
| `@komova/kmv-client-ui-reference` | no | Unified Web @file and @session reference source |
| `@komova/kmv-client-ui-renderer` | no | Browser UI renderer: React slot bindings, ctx.uiRenderer, and the assembled application root |
| `@komova/kmv-client-ui-responsive` | no | Window media-query answers and mobile-device detection for every Web Client Slot component |
| `@komova/kmv-client-ui-schedule` | no | Host task management page and Session reminder catalog |
| `@komova/kmv-client-ui-secret-mask` | no | Web display masking for recognized credentials in sent user text |
| `@komova/kmv-client-ui-session` | no | Session Controller adapter for React and session-scoped slots |
| `@komova/kmv-client-ui-session-panel` | no | Floating Session panel opened from the Session header, composed of sections that plugins register |
| `@komova/kmv-client-ui-session-status` | no | Client Session status table over Host reading records: running state, the effective pending interaction, and read or unread reminders shared by clients of one Host |
| `@komova/kmv-client-ui-settings` | no | Settings domain base plugin: shared configuration forms and the canonical settings slot-type contract |
| `@komova/kmv-client-ui-settings-account` | yes | Manage Komova login and open Platform billing pages |
| `@komova/kmv-client-ui-settings-agent-loop` | no | Settings page of the agent loop on the kmv web client's Plugins page: the parallel tool-call cap of the agent-loop namespace |
| `@komova/kmv-client-ui-settings-general` | no | Settings ownerless-copy and product onboarding plugin: the General section, shell trigger/header chrome content, settings dictionaries, and the versioned welcome notice |
| `@komova/kmv-client-ui-settings-models` | yes | Models settings and shared product-onboarding dialogs over existing settings and credential joins |
| `@komova/kmv-client-ui-settings-session-log` | no | General settings control for Session-log upload with DeepSeek API requests |
| `@komova/kmv-client-ui-settings-shell` | no | Settings page of the shell executor on the kmv web client's Plugins page: the command timeout and the per-stream output cap of the shell namespace |
| `@komova/kmv-client-ui-settings-subagent` | no | Settings page of Subagent delegation on the kmv web client's Plugins page: recursion depth, parallel capacity, the default Subagent model, and the models agents may choose for subagents |
| `@komova/kmv-client-ui-settings-web-search` | no | Settings page for web search and fetch on the kmv web client's Plugins page: the Search and Fetch provider menus, the DeepSeek Search API result count, DeepSeek Search and Fetch API billing, and legacy Messages search settings |
| `@komova/kmv-client-ui-shortcuts` | no | Keyboard shortcut reference, recording, and local preference editing |
| `@komova/kmv-client-ui-sidebar` | no | Sidebar plugin: session multi-level tree, search, grouping, state dots |
| `@komova/kmv-client-ui-sidebar-browser` | no | Sandboxed Web browser tabs for the right Sidebar |
| `@komova/kmv-client-ui-sidebar-documentpreview` | yes | Extensible Sidebar previews for Office documents, spreadsheets, Markdown, code, images, PDF, HTML, and plain text |
| `@komova/kmv-client-ui-sidebar-files` | no | The workspace files page and one workspace directory tree per pane beside docked and floating file previews, listed lazily over the workspaceFiles Remote namespace |
| `@komova/kmv-client-ui-sidebar-right` | no | Right Sidebar: the docking surface's session-bound state, its panel and header expand control, and the navigation service over it |
| `@komova/kmv-client-ui-sidebar-terminal` | no | Interactive shell tabs for the right Sidebar |
| `@komova/kmv-client-ui-skill` | no | Web skill references and the dedicated skill tool row |
| `@komova/kmv-client-ui-slots` | no | Slot registry pure core: typed ordinary Slots and reusable Component Factories, derived props, Store seats, and renderer installation |
| `@komova/kmv-client-ui-subagent` | no | Subagent conversation catalog, continuation routing UI, and '@' reference source |
| `@komova/kmv-client-ui-theme` | yes | Theme plugin: Host bootstrap for the pre-plugin palette; ThemeRuntime for light/dark/system state and icon replacements; --kmw-* token styles and Appearance settings row |
| `@komova/kmv-client-ui-tool` | no | Client Tool call-tree renderer and keyed per-tool presentation slot |
| `@komova/kmv-client-ui-trajectory` | yes | Trajectory event ledger and timing overview with live tool-result inspection |
| `@komova/kmv-client-ui-user-questions` | no | Web ask_user_question composer takeover and plan-review presentation UI |
| `@komova/kmv-client-ui-workspace` | no | Workspace picker plugin: one WorkspacePicker registered into the sidebar and empty-state workspace slots |

## compaction

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-command-compact` | no | Human-facing slash command for explicit session compaction |
| `@komova/kmv-compaction-basic` | yes | Token-meter-driven compaction policy and LLM summarization backend for the Komova |
| `@komova/kmv-compaction-image-offload` | no | Durable image offload for image-capable routes: replace over-budget request images with placeholders and retry |
| `@komova/kmv-compaction-tool-result-pruner` | yes | Replay-safe model-free head/middle/tail pruning for tool-result surface nodes |

## computer-use

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-app-cast` | yes | Agent application casting through Desktop shared textures |
| `@komova/kmv-computer-use` | no | Exclusive named computer-use provider registration |
| `@komova/kmv-cua` | yes | Shared Computer Use application objects, authorization, and logged tool execution |
| `@komova/kmv-cua-animations` | yes | Border and pointer animations on the windows that Computer Use operates |
| `@komova/kmv-cua-macos` | yes | macOS native provider for shared Computer Use application and window objects |
| `@komova/kmv-cua-mcp` | yes | Computer Use as an MCP stdio server: a kmv profile bundle that exposes cua_run_code to external agent apps |
| `@komova/kmv-cua-windows` | yes | Windows C# computer use through shared application and window objects |

## connector

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-cli-account` | yes | Host Service of CLI app plugins: each plugin registers its third-party CLI and account, and the Service gives the model the CLI's absolute path, runs one account operation at a time, and shows the account on the Plugins page |
| `@komova/kmv-dingtalk` | yes | DingTalk plugin: the official dws CLI with its skills, and sign-in from the Plugins page |
| `@komova/kmv-feishu` | yes | Feishu plugin: the official lark-cli with its embedded skills, and account connection from the Plugins page |
| `@komova/kmv-linear` | yes | Linear plugin: Linear's hosted MCP server, authorized through the shared MCP manager |
| `@komova/kmv-notion` | yes | Notion plugin: Notion's hosted MCP server, authorized through the shared MCP manager |
| `@komova/kmv-tencent-docs` | yes | Tencent Docs plugin: Tencent Docs' hosted MCP server, authorized through the shared MCP manager |
| `@komova/kmv-tencent-meeting` | yes | Tencent Meeting plugin: the official tmeet with its skill, and account connection from the Plugins page |
| `@komova/kmv-upstream-skills` | yes | Host Service of CLI app plugins: each plugin registers its entry skill and a pinned directory of the vendor's GitHub repository, and the Service downloads that directory into the Komova cache and lists the entry skill over it |
| `@komova/kmv-wecom` | yes | WeCom plugin: the official wecom-cli with its skills, and authorization from the Plugins page |

## context

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-agent-instructions` | yes | Workspace context loader for AGENTS.md/CLAUDE.md instruction files |
| `@komova/kmv-dev-context` | no | Model context naming the Komova checkout and Web GUI URL without letting either change the system prompt |
| `@komova/kmv-file-reference-local` | yes | ctx.fileReferences provider with bounded fuzzy indexes over the local filesystem or the selected execution host |
| `@komova/kmv-latest-reminder` | yes | Durable per-turn user metadata in the DeepSeek chat application's reminder format |
| `@komova/kmv-progress-updates` | no | Prompt the agent to report progress at natural checkpoints. |
| `@komova/kmv-session-reference` | yes | Cross-session snapshot references and durable untrusted model context (ctx.sessionReferenceResolver) |
| `@komova/kmv-time-context` | yes | Durable per-step context with the current time and elapsed time |
| `@komova/kmv-tmux-context` | yes | Opt-in durable per-step context with this agent's tmux pane and window location |
| `@komova/kmv-working-directory-context` | yes | Session working directory validation and runtime context |

## core

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-agent` | no | Agent interface, registry, initiator scope, and event vocabulary for the Komova |
| `@komova/kmv-agent-default-model` | yes | Default model selection shared by Agent entry points |
| `@komova/kmv-agent-loop` | yes | The concrete agent loop plugin for the Komova |
| `@komova/kmv-session-store` | no | Event-sourced session store for the Komova: the plugin that provides ctx.sessions |
| `@komova/kmv-system-prompt` | yes | System prompt assembly registry for the Komova |
| `@komova/kmv-tool-registry-native` | yes | Native tool registry plugin |
| `@komova/kmv-tool-registry-ptc` | yes | PTC program execution, tool bindings, and generated SDK prompts |
| `@komova/kmv-tools` | no | Tool registry and execution pipeline for the Komova |

## credentials

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-authorization` | no | Authorization seam (ctx.authorization): plugin-owned flows that obtain a credential through a conversation with the human |
| `@komova/kmv-credentials-local` | yes | File-backed credentials provider ($KMV_HOME/.env under the live process environment) for the Komova |

## deliverables

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-deliverable-file-references` | no | Shared model guidance for file links and deliverables across Komova hosts |
| `@komova/kmv-tool-present` | yes | Explicit workspace file delivery declarations for the Komova |
| `@komova/kmv-workspace-changes` | yes | Per-turn workspace file changes recorded from git working-tree snapshots and whole-file captures, with per-file comparisons, for the Komova |

## document

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-office-kit` | yes | Shared Office rendering, conversion, and recalculation with bounded queues and caching |
| `@komova/kmv-tool-document` | yes | Model-facing Office tools for rendering, converting, and recalculating documents |

## experimental

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-client-ui-connectors` | no | Plugins page tab that lists, installs, and opens the official connectors and manages custom MCP servers |
| `@komova/kmv-client-ui-exec-host` | yes | Workspaces of folders on registered execution hosts, whose Sessions run their tool calls there |
| `@komova/kmv-client-ui-im-connector` | no | IM bots page in the sidebar: add Feishu/Lark or QQ bots by QR code or credentials in a dialog, edit access and dispatch, check readiness |
| `@komova/kmv-client-ui-office-frame-forwarding` | yes | Experimental Desktop Office native read-only preview |
| `@komova/kmv-client-ui-read-aloud` | no | Read assistant replies aloud from the message action row |
| `@komova/kmv-client-ui-sidechat` | no | Branch the conversation at its current point into a side conversation that opens in the right Sidebar |
| `@komova/kmv-client-ui-slot-inspector` | no | Experimental Slot and Factory tree inspector tab in the Developer tools bottom panel |
| `@komova/kmv-client-ui-worktree` | no | New Session option that starts a Session in a Git worktree, with its creation card and the worktree row settings |
| `@komova/kmv-exec-host` | yes | Runs tool-owned functions in provider-managed execution processes, with calls back to host handlers |
| `@komova/kmv-exec-host-local` | yes | Local execution host provider using a managed Node process |
| `@komova/kmv-exec-host-policy` | yes | Limits the tool calls of a Session to the execution hosts added for it and lets the model switch among them |
| `@komova/kmv-exec-host-ssh` | yes | OpenSSH transport for the execution host, with strict host-key checking |
| `@komova/kmv-exec-host-ssh-config` | yes | Execution hosts contributed from OpenSSH configuration aliases |
| `@komova/kmv-experimental-api-speech-to-text` | yes | Authenticated experimental speech transcription for browser clients |
| `@komova/kmv-experimental-auto-review` | no | Per-tool LLM authorization review for the Komova Auto permission preset |
| `@komova/kmv-experimental-browser-use-chrome-devtools-mcp` | yes | Experimental per-Session Chromium browser tools through chrome-devtools-mcp |
| `@komova/kmv-experimental-browser-use-playwright-mcp` | yes | Experimental per-Session Chromium browser tools through @playwright/mcp |
| `@komova/kmv-experimental-browser-use-stagehand-native` | yes | Experimental Stagehand browser tools with separately configured native models |
| `@komova/kmv-experimental-claude-code-mods` | yes | Experimental bridge: load Claude Code mods (hooks modules) and run their hook chains on Komova extension points |
| `@komova/kmv-experimental-client-ui-claude-code-mods` | no | Web band above the prompt for Claude Code mods: draws each session's mod tree and sends button presses back to the bridge |
| `@komova/kmv-experimental-client-ui-cot-translation` | yes | Optional machine translation of expanded reasoning, preserving original Session text |
| `@komova/kmv-experimental-client-ui-forge` | yes | Session panel entries for a Session's change requests and local changes, the review page, and their Host Remote |
| `@komova/kmv-experimental-client-ui-stats` | no | Per-turn and per-step context, timing, cache, and tool-cost table contributed as an experimental conversation View |
| `@komova/kmv-experimental-client-ui-voice-input` | no | Record speech and insert editable text into the conversation draft |
| `@komova/kmv-experimental-computer-use-cua-driver-mcp` | yes | Experimental computer use through an installed Cua Driver MCP executable |
| `@komova/kmv-experimental-computer-use-cua-driver-native` | no | Experimental computer-use provider embedding the Cua Driver native npm SDK |
| `@komova/kmv-experimental-forge` | yes | Provider-neutral change request registry with shared status polling |
| `@komova/kmv-experimental-forge-github` | yes | GitHub provider for the experimental forge registry, read through the GitHub CLI on the host |
| `@komova/kmv-experimental-forge-session` | yes | Binds change requests to the Session that created, pushed, or tracked them |
| `@komova/kmv-experimental-inspector` | yes | Experimental cross-realm CDP hub for Host debugging and Client Runtime inspection |
| `@komova/kmv-experimental-session-inspector` | no | Experimental virtualized Session log and live Chat group/node inspectors |
| `@komova/kmv-experimental-speech-to-text` | yes | Experimental speech recognition with independently selectable providers |
| `@komova/kmv-experimental-speech-to-text-sensevoice` | yes | Local SenseVoice ONNX transcription with a managed sherpa-onnx process |
| `@komova/kmv-experimental-subagent-oar` | yes | Experimental one-shot subagents through OAR runtimes |
| `@komova/kmv-experimental-tool-subagent-oar` | yes | Delegate standalone tasks to configured external subagent providers |
| `@komova/kmv-experimental-tool-worktree` | no | Model tool that creates and enters a new Git worktree |
| `@komova/kmv-experimental-translator` | yes | Machine translation with reusable Session results |
| `@komova/kmv-experimental-worktree` | yes | Creates Git worktrees for Sessions, starts a new Session in a requested worktree, and restores a removed one |
| `@komova/kmv-forge-gitlab` | yes | GitLab provider for the experimental forge registry, read and written through the GitLab CLI on the host |
| `@komova/kmv-hooks-claude-code` | yes | Bridge plugin: run a Claude Code hooks.json / settings hook config on the Komova interception seams |
| `@komova/kmv-hooks-codex` | yes | Bridge plugin: run a Codex hooks.json hook config on the Komova interception seams |
| `@komova/kmv-im` | yes | Platform-neutral IM host: intake, message store, im/message waterfall, hosted sessions, send funnel and output renderers |
| `@komova/kmv-im-connector` | no | IM bots created at run time: platform registration, bot records and secrets, adapter lifecycle and admission rules |
| `@komova/kmv-im-connector-lark` | no | Feishu / Lark bots for the IM connector: the lark platform, QR-code app registration and readiness checks |
| `@komova/kmv-im-connector-qq` | no | QQ official bots for the IM connector: the qq platform, QR-code bot binding and credential checks |
| `@komova/kmv-im-session-commands` | yes | Slash-command handling at the head of the kmv-im message waterfall |
| `@komova/kmv-im-telegram-store` | no | Durable session storage of the Telegram IM adapter: authorization keys as credential records, update cursors and caches in a storage domain |
| `@komova/kmv-llm-mock` | yes | Keyless mock model route that answers every call with fixed text |
| `@komova/kmv-read-aloud` | yes | Experimental paced read-aloud of assistant replies for browser clients |
| `@komova/kmv-sandbox-policy-git` | no | Grants a Session that works in a linked Git worktree write access to its repository's Git directory |
| `@komova/kmv-session-auto-resume` | yes | Resume the Sessions a Host restart interrupted, asking first when the previous Host process stopped soon after starting |
| `@komova/kmv-session-title-all-prompts-llm` | yes | All-user-messages LLM provider plugin for Komova session titles |
| `@komova/kmv-skill-badge` | no | Bundled kmv badge skill provider for Komova |
| `@komova/kmv-speech-to-text-deepseek` | yes | DeepSeek speech recognition through the /v1/tools/asr API, authenticated by the Komova account or API key |
| `@komova/kmv-terminal-panel` | yes | Persistent Agent terminals shown in the Web sidebar, plus read-only access to the user's terminals |
| `@komova/kmv-text-to-speech` | yes | Experimental speech synthesis with independently registered providers |
| `@komova/kmv-text-to-speech-deepseek` | yes | DeepSeek speech synthesis through the /v1/tools/tts API, authenticated by the Komova account or API key |
| `@komova/kmv-timeline` | yes | Replace Todo in long-running sessions with task trees, a live progress bar, and timed reports |
| `@komova/kmv-tool-session-query` | yes | Workspace-authorized model-facing session history search, trace, and event read tools |
| `@komova/kmv-tool-terminal` | yes | Six model-facing persistent PTY tools with owner isolation and generic background-job integration |
| `@komova/kmv-webhook` | no | Fire-and-forget webhook rule runtime that creates Workspace-backed Komova Sessions |
| `@komova/kmv-webhook-github` | yes | Signed GitHub HTTP webhook adapter for the Komova webhook runtime |

## extensions

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-client-ui-cordis` | no | Cordis dynamic-plugin definition card: the keyed cordis_define tool row with its run/stop switch |
| `@komova/kmv-cordis-client-runner` | no | Browser half of dynamic dual-half plugin packages: event subscription, closure evaluation, guard facade, and loader entries |
| `@komova/kmv-cordis-host-runner` | yes | Dynamic package definition registry, host-half sandbox lifecycle, and invoke handler table for model-mounted dual-half packages |
| `@komova/kmv-creation-recommendations` | no | Create persistent removable interface plugins from explicit conversation needs |
| `@komova/kmv-plugin-recommendations` | no | Official plugin suggestions with explicit user activation and persistent conversation decisions |
| `@komova/kmv-tool-cordis` | no | Read-only runtime API inspection for Komova plugin development |

## feedback

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-command-feedback` | no | Log-only session feedback: the record event, the sessionFeedback Host Remote, and the human-facing slash command |
| `@komova/kmv-message-feedback` | yes | Canonical Session-log ratings and notes for finalized assistant messages |

## fs

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-fs-local` | yes | Local-filesystem implementation of the Komova filesystem seam (ctx.fs) |
| `@komova/kmv-fs-observation-policy` | no | File-context policy plugin for the Komova — observed-state, read-before-edit, and version-guarded write/edit added over the ctx.fs provider seam through the fs/* event gate (no service API) |
| `@komova/kmv-fs-sandbox` | yes | Sandbox-enforcing implementation of the Komova filesystem seam: fences write/edit by the per-call sandbox mode (read-only denies mutation, workspace-write contains it to the workspace + temp roots) while reads pass through |
| `@komova/kmv-tool-fs` | yes | Model-facing filesystem tools (read, write, edit) over the Komova filesystem seam (ctx.fs) |
| `@komova/kmv-tool-fs-search` | yes | Model-facing filesystem discovery tools (glob, grep) backed by the packaged ripgrep binary (@vscode/ripgrep) |
| `@komova/kmv-tool-str-replace-editor` | yes | Model-facing view, create, literal replace, and line insert tool over Komova filesystem service |

## goal

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-command-goal` | no | Human-facing slash command for persisted same-session goals |
| `@komova/kmv-goal` | yes | Event-sourced same-session goal state and lifecycle service for the Komova |
| `@komova/kmv-goal-round-driver` | no | Race-fenced same-session goal-round driver |
| `@komova/kmv-tool-goal` | yes | Model-facing same-session goal tools with execution-time authority checks |

## guard

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-repeat-tool-reminder` | yes | Repeat-tool-call guard plugin: advisory reminders when an agent loops on identical tool calls |
| `@komova/kmv-tool-call-timeout-policy` | no | Tool-call timeout policy: a tools/execute wrapper that arms a per-tool deadline on exec.signal and returns TOOL_TIMEOUT when it wins |

## host

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-device-hub` | yes | Host device identities, authenticated presence, and the device directory |
| `@komova/kmv-host-authentication-desktop` | yes | Desktop private-channel authentication provider |
| `@komova/kmv-host-authentication-token` | yes | Default token authentication provider and HTTP cookie exchange |
| `@komova/kmv-host-directory-picker-auto` | no | Adaptive directory picker: resolves the host situation at boot, mounts the native or browse backend, and advertises that choice to its browser half, which fills ui-workspace's directory flows with the matching surface Factory |
| `@komova/kmv-host-directory-picker-browse` | yes | In-app browsing backend of the directory-picker seam (listing/creation primitives over the host filesystem) |
| `@komova/kmv-host-directory-picker-native` | no | Native-OS-chooser backend of the directory-picker seam for the Komova web GUI host |
| `@komova/kmv-host-frontend-static` | yes | SPA dist server for the Web shell: owns the webserver fallback seat, serving explicit index entries and static assets with traversal rejection and 404 misses |
| `@komova/kmv-host-open-in-app` | yes | Host half of open-in-app: resolved application catalog, icons, and the launch endpoint as three webServer routes |
| `@komova/kmv-host-plugin-inventory` | no | Read-only Remote projection of current Cordis Loader plugin state |
| `@komova/kmv-host-product-telemetry-otel` | yes | Explicit product usage events exported through OpenTelemetry HTTP logs |
| `@komova/kmv-host-webserver` | yes | Web route-registration plugin: HTTP and upgrade routes, per-Peer index transform taps, and static dist fallback |

## interaction

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-action-cards` | yes | Optional action cards below answers: card state, user actions and status notices |
| `@komova/kmv-commands` | no | Plugin-owned human command registry for Komova UIs |
| `@komova/kmv-permission-presets` | yes | User-facing permission presets (ctx.permissionPresets) for the Komova: one product-level Permissions select bundling the sandbox-mode and approval-policy knobs, written through to their own session events |
| `@komova/kmv-tool-ask-user` | yes | Model-facing ask_user_question tool over the ctx.userQuestions seam |
| `@komova/kmv-user-approval` | yes | User-approval seam (ctx.approval) for the Komova: one-shot permission decisions dispatched to composed answerers over the approval/request waterfall, fail-closed by default |
| `@komova/kmv-user-questions` | no | Abstract user-questions seam (ctx.userQuestions) for asking the human during agent runs |

## jobs

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-jobs-local` | yes | Process-local implementation of the Komova background job registry seam |
| `@komova/kmv-tool-jobs` | yes | Model-facing background job control tools (job_output, job_list, job_kill) over the ctx.jobs registry |

## llm

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-auxiliary-model` | yes | Select a model and reasoning effort for each auxiliary task |
| `@komova/kmv-deepseek-llm-api-extensions` | no | Additive request-field registry for the official DeepSeek LLM API adapter |
| `@komova/kmv-llm` | no | Provider-neutral LLM service interface for the Komova |
| `@komova/kmv-llm-deepseek-api-key` | yes | DeepSeek api-key provider authentication and discovery |
| `@komova/kmv-llm-komova-account` | yes | Komova account provider authentication and discovery |
| `@komova/kmv-llm-pi-ai` | yes | pi-ai-backed DeepSeek adapter for the Komova LLM seam (design-verification twin of kmv-llm-deepseek) |
| `@komova/kmv-llm-retry` | yes | Provider-routed LLM request retry policy for the Komova |
| `@komova/kmv-plugin-package-inventory-deepseek` | yes | Active Loader-backed plugin package inventory for official DeepSeek LLM API requests |
| `@komova/kmv-token-meter` | yes | Replay-aware token measurement service (ctx.tokenMeter) for the Komova |

## lsp

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-lsp` | no | Abstract LSP capability seam (ctx.lsp) for the Komova — language-server provider registry keyed by branded id and extension mapping, order-independent per-query selection, normalized definition/references/implementation/hover requests and results, and the LspError taxonomy |
| `@komova/kmv-lsp-stdio` | yes | Generic stdio language-server provider for the Komova LSP capability seam (ctx.lsp) — spawns configured servers, translates JSON-RPC, and serves transient-open goToDefinition/findReferences/goToImplementation/hover queries in the host filesystem namespace |
| `@komova/kmv-tool-lsp` | yes | Model-facing lsp tool over the Komova LSP capability seam (ctx.lsp) — one read-only tool with goToDefinition/findReferences/goToImplementation/hover operations, one-based UTF-16 cursor coordinates, bounded location rendering, and hover normalization |

## mcp

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-mcp-account` | no | MCP connector accounts on the Plugins page: each connector's OAuth server in the connector account registry, authorized through the MCP manager |
| `@komova/kmv-mcp-client` | yes | MCP client bridge: connects to MCP servers and registers their tools on ctx.tools |
| `@komova/kmv-mcp-manager` | yes | MCP server manager: a settings-driven fleet of mcp-client instances with runtime status, restart, and probe |
| `@komova/kmv-mcp-resources` | no | Scoped MCP resource discovery and reading through shared model tools |

## plan

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-plan-mode` | yes | Logged per-agent plan mode with deployment guidance, a direct slash command, and a user-reviewed exit |

## preset

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-agent-preset` | yes | Declare an Agent capability composition in Cordis YAML |
| `@komova/kmv-agent-preset-registry` | yes | Declarative Agent preset registry and profile-backed editing |
| `@komova/kmv-persona` | yes | Composition-authored deployment persona section for the Komova |

## ptc-runtime

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-ptc-runtime-node` | yes | Node PTC execution with async function, REPL, scoped REPL and VM Script evaluators and optional retained state |

## sandbox

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-sandbox-local` | yes | Local process-sandbox backends for the Komova sandbox seam: bwrap, the npm-distributed landlock-run launcher, macOS Seatbelt, or the Windows ACL restricted-token runner — functionally probed, fail-closed |
| `@komova/kmv-sandbox-policy` | yes | Per-call sandbox policy resolver and current model context: deployment fallbacks plus each session's mode and workspace root, shared by every enforcing capability family |

## schedule

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-schedule` | yes | Host-wide durable reminders with shared management and delivery to existing or new Sessions |
| `@komova/kmv-tool-schedule` | no | Model-facing scheduled task tools (schedule_create, schedule_list, schedule_view, schedule_edit) over the Host ctx.schedule service |

## sdk

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-sdk-jsonrpc-server` | yes | Stdio JSON-RPC server plugin for out-of-process Komova SDK clients |

## session

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-message-quotes` | no | Selected-text quotation and Markdown blockquote presentation |
| `@komova/kmv-session-checkpoint-policy` | no | Semantic session durability checkpoints before model requests and tool side effects |
| `@komova/kmv-session-data-persisted` | no | Persisted SessionData service (ctx.sessionData): in-memory Session logs stored through the mounted session persistence backend |
| `@komova/kmv-session-environment` | no | Records the saved environment a Session follows, keeps the Session's other directories in step with it, grants workspace-write under them, and lists them in the model context |
| `@komova/kmv-session-log-deepseek` | yes | Incremental lossless session-log request extension for the official DeepSeek LLM API |
| `@komova/kmv-session-persistence-jsonl` | yes | JSONL durable session persistence backend for the Komova |
| `@komova/kmv-session-persistence-sqlite` | yes | SQLite Session event storage backend for the Komova |
| `@komova/kmv-session-projection` | no | Session-projection seam: the merge-extensible projection type table, the provider contract, and the ctx.sessionProjections registry serving whole current values of log-derived per-session state |
| `@komova/kmv-session-projection-cache` | yes | Persisted projection cache (ctx.sessionProjectionCache): durable per-session checkpoint records on the session_projcache storage domain (per-record layout), throttled write-behind, and the cached listing read |
| `@komova/kmv-session-stats` | no | Whole-log conversation counts and wall times projection (sessionStats) for the Komova |
| `@komova/kmv-session-telemetry-otel` | yes | Feedback-authorized Session logs over byte-bounded OpenTelemetry HTTP requests |
| `@komova/kmv-session-title` | yes | Log-backed session title service and provider registry for the Komova |
| `@komova/kmv-session-title-first-prompt-llm` | yes | First-message LLM provider plugin for Komova session titles |
| `@komova/kmv-session-turn-outline` | no | Whole-log turn outline projection (turnOutline) for the Komova |
| `@komova/kmv-tool-session-control` | no | Send model-authored messages to ordinary Web Sessions with acceptance receipts |
| `@komova/kmv-working-directory` | yes | Session working directories with durable changes and change notices |

## session-query

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-session-log-export` | yes | Web Session-log ZIP export and Session Markdown copy |
| `@komova/kmv-session-query-sqlite` | yes | Concrete ctx.sessionQuery backend with SQLite FTS5 search |
| `@komova/kmv-tool-session-list` | no | Read-only paginated Workspace and Session metadata tools |

## settings

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-settings` | no | Abstract user-settings seam (ctx.settings) for the Komova |

## shared-texture

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-frame-forwarding` | yes | Native frame forwarding: transferable channels whose producer processes present frames through Desktop shared textures |
| `@komova/kmv-shared-texture` | no | Host and Client shared-texture Cordis services (ctx.sharedTexture) and renderer bridge types |

## shell

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-bash-local` | yes | Local-subprocess implementation of the Komova bash executor seam |
| `@komova/kmv-bash-sandbox` | yes | Sandbox-consuming implementation of the Komova bash executor seam (confines every command via ctx.sandbox, reports denial/enforcement result facts) |
| `@komova/kmv-pwsh-local` | yes | Local PowerShell implementation of the Komova bash executor seam |
| `@komova/kmv-pwsh-sandbox` | yes | Sandbox-consuming implementation of the Komova PowerShell executor seam (confines every command via ctx.sandbox, reports denial/enforcement result facts) |
| `@komova/kmv-shell-env` | yes | Tool-independent managed KMV_* shell environment registry |
| `@komova/kmv-tool-bash` | yes | Model-facing bash tool with optional generic background-job and sandbox-escalation support |
| `@komova/kmv-tool-bash-persistent` | yes | Model-facing owner-scoped persistent Bash tool backed by Komova PTY service |
| `@komova/kmv-tool-pwsh` | yes | Model-facing pwsh tool over the bash executor seam |
| `@komova/kmv-tool-pwsh-persistent` | yes | Model-facing owner-scoped persistent PowerShell tool backed by Komova PTY service |

## skill

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-skill` | yes | Agent skill provider registry for the Komova |
| `@komova/kmv-skill-filesystem` | yes | Local filesystem skill provider for the Komova |
| `@komova/kmv-skill-office` | yes | Bundled Word, PowerPoint, and Excel workflows and Office operation guidance |
| `@komova/kmv-tool-skill` | yes | Model-facing skill loading tool for the Komova |
| `@komova/kmv-tool-workspace-dependencies` | yes | The load_workspace_dependencies tool: absolute paths into a bundled Python, Node.js, and pnpm payload |

## spill

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-spill-local` | yes | Local-filesystem implementation of the Komova spill storage seam (private session-scoped files) |
| `@komova/kmv-spill-policy` | yes | Token-budgeted tool-result retention with recoverable text and image paths |

## ssh

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-fs-ssh` | no | Filesystem provider over the shared POSIX SSH helper |
| `@komova/kmv-sandbox-ssh` | no | Remote POSIX sandbox argv provider over the shared SSH helper |
| `@komova/kmv-ssh` | yes | Shared OpenSSH connection and versioned POSIX remote helper |
| `@komova/kmv-subprocess-ssh` | no | Subprocess and terminal provider over the shared POSIX SSH helper |

## storage

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-storage` | no | Storage hub (ctx.storage): named backend registry plus mounted data-form facilities for the Komova |
| `@komova/kmv-storage-domain` | yes | Domain data form (ctx.storage.domain): schema-validated, event-emitting KV domains over storage backends for the Komova |
| `@komova/kmv-storage-json` | yes | JSON file KV storage backend for the Komova storage hub |
| `@komova/kmv-storage-sqlite` | yes | SQLite storage backend (kv facet) for the Komova storage hub |

## subagent

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-subagent` | yes | Abstract subagent seam (ctx.subagents): named-provider registry for delegating to child agents |
| `@komova/kmv-subagent-acp` | yes | Out-of-process ACP subagent backend: drives a child agent in a spawned subprocess over the Agent Client Protocol |
| `@komova/kmv-subagent-claude-code` | yes | One-shot Claude Code subagent provider over the official Agent SDK |
| `@komova/kmv-subagent-codex` | yes | One-shot Codex subagent provider over the official app-server protocol |
| `@komova/kmv-subagent-fork-in-process` | yes | In-process fork subagent backend: runs a child agent seeded with a prefix of the parent's log |
| `@komova/kmv-subagent-kmv-sdk` | yes | Out-of-process SDK subagent backend: drives a child Komova runtime subprocess over stdio JSON-RPC through the TypeScript SDK client |
| `@komova/kmv-subagent-spawn-in-process` | yes | In-process spawn subagent backend: runs a fresh child agent on ctx.agents |
| `@komova/kmv-tool-subagent` | yes | Model-facing subagent delegation tool over the ctx.subagents seam |
| `@komova/kmv-tool-subagent-control` | yes | Shared messaging, interruption, and child discovery tools for subagents |

## subprocess

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-subprocess-local` | no | Local-subprocess implementation of the Komova subprocess seam |

## team

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-agent-team` | yes | Shared task DAG and change waits for subagent trees |
| `@komova/kmv-tool-agent-team` | yes | Scoped model-facing Agent Teams tools over ctx.agentTeams |

## telemetry

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-otel` | yes | Cordis service for independent ordinary-event and byte-bounded Session-log OTLP channels |

## terminal

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-terminal` | no | Persistent PTY session seam for the Komova — owner-scoped ids, backend registry, interactive sends, reads, signals, and awaited cleanup |
| `@komova/kmv-terminal-bash` | yes | Persistent shell PTY backend over the Komova subprocess terminal primitive |

## test-support

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-llm-replay` | yes | Replay LLM plugin: short-circuits llm/stream with model chunks reconstructed from a recorded session JSONL (keyless snapshot tests) |

## todo

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-tool-todo` | yes | Model-facing todo_write tool over the Komova event-sourced session log |

## typert

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-typert-loader` | yes | Loader integration for generated Typert package contributions |

## web

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-tool-web` | yes | Model-facing web tools (web_search, web_fetch) over the Komova web capability seam (ctx.web) |
| `@komova/kmv-web` | yes | Abstract web access capability seam (ctx.web) for the Komova — search/fetch provider registry, registration-order-independent selection, request/result vocabulary, and the WebError taxonomy |
| `@komova/kmv-web-deepseek-api` | yes | DeepSeek Search and Fetch API providers for the Komova web capability seam (ctx.web) |
| `@komova/kmv-web-fetch-http` | yes | Anonymous HTTP(S) fetch provider for the Komova web capability seam (ctx.web) |
| `@komova/kmv-web-search-brave` | yes | Brave Search provider for the Komova web capability seam (ctx.web) |
| `@komova/kmv-web-search-deepseek` | yes | DeepSeek-backed search provider (native web_search via the Anthropic-compatible API) for the Komova web capability seam (ctx.web) |

## workspace

| Package | Config | Description |
|---|---|---|
| `@komova/kmv-workspace` | yes | Workspace entity registry (ctx.workspaceRegistry): durable workspace records, their saved environments, and session membership by id over the domain data form for the Komova |
