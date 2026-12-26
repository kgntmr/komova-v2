- button "Agent run completed {{clock}}" [expanded]:
  - text: Agent run completed
  - time: {{clock}}
- paragraph: This notification triggered this response.
- text: Background subagent agent-1 finished and will do no further work unless you send it more.Its closing message:## Research result The original child reply stays available.

- button "Agent run stopped {{clock}}" [expanded]:
  - text: Agent run stopped
  - time: {{clock}}
- paragraph: This notification triggered this response.
- text: Background subagent agent-1 was stopped before it finished.Its closing message:## Research result The original child reply stays available.

- button "Agent run failed {{clock}}" [expanded]:
  - text: Agent run failed
  - time: {{clock}}
- paragraph: This notification triggered this response.
- text: Background subagent agent-1 failed before it finished.Its closing message:## Research result The original child reply stays available.

- button "Agent reached the token limit {{clock}}" [expanded]:
  - text: Agent reached the token limit
  - time: {{clock}}
- paragraph: This notification triggered this response.
- text: Background subagent agent-1 ran out of room before it finished.Its closing message:## Research result The original child reply stays available.

- button "Agent declined the task {{clock}}" [expanded]:
  - text: Agent declined the task
  - time: {{clock}}
- paragraph: This notification triggered this response.
- text: Background subagent agent-1 declined the task.Its closing message:## Research result The original child reply stays available.

- button "Agent run completed {{clock}}" [expanded]:
  - text: Agent run completed
  - time: {{clock}}
- paragraph: This notification triggered this response.
- text: Background subagent agent-1 finished and will do no further work unless you send it more.It left no closing message.

- button "Subtask status updated {{clock}}" [expanded]:
  - text: Subtask status updated
  - time: {{clock}}
- paragraph: This notification triggered this response.
- text: Background subagent finished.
