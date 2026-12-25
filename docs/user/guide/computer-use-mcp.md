# Computer use MCP

English | [中文](computer-use-mcp.zh.md)

Apps such as Claude Code, Cursor, or VS Code can use Komova's built-in Computer Use MCP server (`@komova/kmv-cua-mcp`). The client communicates with Komova over `stdio`, and when the model calls a tool, Komova runs the desktop action on your computer and returns the results.

If you already use computer use directly inside Komova, see [Computer use](./computer-use.md) instead. The third-party client examples below are provided for interoperability only and do not imply endorsement or support by DeepSeek.

## Table of Contents

- [Install the `kmv` command](#install-the-kmv-command)
- [Grant system permissions](#grant-system-permissions)
- [Connect your MCP client](#connect-your-mcp-client)
- [Available tools](#available-tools)
- [Environment variables](#environment-variables)
- [Further Exploration](#further-exploration)

<a id="install-the-kmv-command"></a>
## Install the `kmv` command

1. Install the Komova Desktop app (or install the `kmv` npm CLI).
2. If you use Desktop, open the app and select **Manage kmv Command…** from the **Komova** menu on macOS or the **Application** menu on Windows. Click **Install** and authenticate as an administrator if prompted.

   ![Manage kmv Command in the macOS Komova menu and the Windows Application menu](computer-use-install-kmv.png)

3. Open a new terminal and verify the installation:
   - **macOS** — Run `which kmv` and note the absolute path (usually `/usr/local/bin/kmv`).
   - **Windows** — Run `kmv --version` and check that it prints a version number.

<a id="grant-system-permissions"></a>
## Grant system permissions

On macOS, follow [Enable computer use](./computer-use.md#enable-computer-use) to grant Accessibility and Screen Recording permissions. If you have already done so in Komova, you can skip this step.

If you installed only the `kmv` npm CLI, run `kmv web` in a terminal first, follow the same steps on the page it opens, and close it afterwards. `kmv web` and the MCP server use the same helper, so you grant the permissions once.

<a id="connect-your-mcp-client"></a>
## Connect your MCP client

By default, `KMV_CUA_CONSENT` is `elicit`. The MCP client asks for permission to access an app and asks separately the first time the agent requests control of the system mouse or keyboard. For unattended runs such as `claude -p`, use `allow` only if you want Komova to **automatically approve both kinds of requests** for this connection.

### Claude Code

**macOS** — Replace `/absolute/path/to/kmv` with the path from `which kmv`, then run:

```sh
claude mcp add-json kmv_cua '{"type":"stdio","command":"/absolute/path/to/kmv","args":["--profile","cua-mcp"],"env":{"KMV_CUA_CONSENT":"elicit"},"timeout":600000,"alwaysLoad":true}'
```

**Windows** — Run this command in Command Prompt (`cmd.exe`):

```bat
claude mcp add-json kmv_cua "{\"type\":\"stdio\",\"command\":\"cmd\",\"args\":[\"/c\",\"kmv\",\"--profile\",\"cua-mcp\"],\"env\":{\"KMV_CUA_CONSENT\":\"elicit\"},\"timeout\":600000,\"alwaysLoad\":true}"
```

By default, this applies only to the current project. Add `--scope user` after `add-json` to use it across all your projects. Run `claude mcp list` and check that `kmv_cua` is connected.

### Other MCP clients

For clients such as Cursor that use `mcpServers`, add the `kmv_cua` entry to your configuration. In [VS Code's `.vscode/mcp.json`](https://code.visualstudio.com/docs/agents/reference/mcp-configuration), use `servers` as the top-level key.

::: code-group

```json [macOS]
{
  "mcpServers": {
    "kmv_cua": {
      "type": "stdio",
      "command": "/absolute/path/to/kmv",
      "args": ["--profile", "cua-mcp"],
      "env": { "KMV_CUA_CONSENT": "elicit" }
    }
  }
}
```

```json [Windows]
{
  "mcpServers": {
    "kmv_cua": {
      "type": "stdio",
      "command": "cmd",
      "args": ["/c", "kmv", "--profile", "cua-mcp"],
      "env": { "KMV_CUA_CONSENT": "elicit" }
    }
  }
}
```

:::

On macOS, replace `/absolute/path/to/kmv` with the path returned by `which kmv`.

<a id="available-tools"></a>
## Available tools

| Tool | Description |
| --- | --- |
| `cua_get_api_reference` | Returns the `cua` API reference. The server asks the model to call this tool at the start of each conversation. |
| `cua_run_code` | Runs a TypeScript program and returns its text output and screenshots. Variables and handles persist across calls on the same connection. |
| `cua_reset` | Clears variables, imports, app objects, and window objects for the connection. Existing app permissions stay in effect. |

Only `cua_run_code` takes parameters:

| Parameter | Required | Description |
| --- | --- | --- |
| `code` | Yes | TypeScript program that uses the `cua` API to interact with apps. |
| `description` | Yes | One sentence describing what the program does. |
| `timeoutMs` | No | Timeout in milliseconds. Defaults to `120000`, with a maximum of `600000`. |

<a id="environment-variables"></a>
## Environment variables

Set these optional variables in the `env` object of your MCP client's server configuration:

| Variable | Default | Description |
| --- | --- | --- |
| `KMV_HOME` | `~/.kmv` on macOS, `%USERPROFILE%\.kmv` on Windows | Stores profiles, session logs, and screenshots. |
| `KMV_CUA_CONSENT` | `elicit` | `elicit` asks the client to confirm app access and system mouse or keyboard control. `allow` approves both automatically for the connection. |
| `KMV_CUA_WORKSPACE` | `$KMV_HOME/cua-mcp/workspace` | Working directory for programs. Specify an absolute path. |
| `KMV_PERMISSION_MODE` | `workspace-write` | Controls program file access: `workspace-write` limits writes to the workspace, `read-only` prevents writes, and `danger-full-access` removes file access restrictions. |

<a id="further-exploration"></a>
## Further Exploration

- [Computer use](./computer-use.md) — enable and use computer use directly inside Komova, including macOS permissions and source-build setup.
- [Computer use subsystem](../../subsystems/computer-use.md) — provider registration, events, and shared capabilities.
- [Computer Use MCP server](../../../packages/computer-use/cua-mcp/README.md) — Codex setup, Python runtime usage, and MCP server details.
