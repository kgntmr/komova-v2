## Menu

- group "Swarm":
  - text: Enable Swarm
  - switch "Enable Swarm" [checked]
  - paragraph: Coordinate work and progress across agents with a shared task board for better results on complex tasks, with correspondingly higher token costs.

## Confirmation

- dialog "Disable Swarm?":
  - heading "Disable Swarm?" [level=2]
  - button "Close"
  - paragraph: Disabling Swarm during a conversation stops the use of shared task tools and coordination instructions.
  - paragraph: Disabling it may affect cache reuse, increase subsequent token usage and costs, and affect collaboration on the current task.
  - button "Cancel"
  - button "Disable"
