// Keep the previous session's handles to exercise their cancellation.
export default function({ actions }) {
  (window.tableCommands ??= []).push(actions);
}
