# Komova product terminology and brand registry

The words Komova's user-facing English uses: interface text, plugin overview pages, notices and dialogs. [`scripts/product-terminology.ts`](../scripts/product-terminology.ts) lists the retired words, and its spec fails when an interface dictionary uses one. Change that file and this page together.

## Brand

| Name | Use |
| --- | --- |
| Komova | The product. Never "Harness" or "DeepSeek Harness". |
| Komova Computer Use | The macOS helper app, as System Settings lists it. |
| DeepSeek | Only where it names the AI provider, its models or its service. |

## Words

| Write | Instead of | Notes |
| --- | --- | --- |
| Conversation, New chat | Session, New session | A login session (desktop, Telegram or paired device) keeps "session". |
| Agent | Subagent | |
| Swarm | Agent teamwork, multi-agent execution | |
| Plan & Execute | Plan mode | |
| Activity | Trajectory, execution trace | |
| Tool activity, tool action | Tool calls, tool call | |
| Execution environment | Sandbox | State the restriction where it matters: "outside the restricted execution environment". |
| Context optimisation | Context compaction | The `/compact` command and the "Compact" view style keep their names. |
| Integrations, Connected tools | Connectors, MCP servers, MCP tools | Keep "MCP" when the sentence is about the protocol. |
| Labs | Experimental | |
| Scheduled tasks | Automation tasks | |
| Local Agent | Computer use | |
| AI provider, Model settings | Model provider, model configuration | |

Skill, Skill library, Workspace, Memory and Browser keep their names.

## Messages

| Write | Instead of |
| --- | --- |
| Unable to generate a response | This turn failed, inference failed |
| Waiting for your approval | Awaiting approval |
| Stopped | Terminated |

## Rules

- English only, in sentence case.
- "Preview" names a preview of a document, image or web page.
- Technical identifiers keep their names: package names, commands, settings keys, file names, wire fields and code symbols.
- Text the model reads, package error messages, the documentation under `docs/` and the hidden sign-in and usage pages are outside this registry.
