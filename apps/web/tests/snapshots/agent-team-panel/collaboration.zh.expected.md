## Menu

- group "Agent teamwork":
  - text: Enable agent teamwork
  - switch "Enable agent teamwork" [checked]
  - paragraph: Coordinate work and progress across agents with a shared task board for better results on complex tasks, with correspondingly higher token costs.

## Confirmation

- dialog "Disable agent teamwork?":
  - heading "Disable agent teamwork?" [level=2]
  - button "Close"
  - paragraph: Disabling agent teamwork during a conversation stops the use of shared task tools and team coordination instructions.
  - paragraph: Close后可能影响缓存复用、增加后续 token Usage与开销， and 影响当前To-dos的协作效果。
  - button "Cancel"
  - button "Disable"
