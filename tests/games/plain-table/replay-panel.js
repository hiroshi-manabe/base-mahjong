// Retain the handles in this fixture only, so the test can call a stale
// panel after returning to the list and opening the same exercise again.
export default function({ layer, signal, subscribe, seek, play, pause }) {
  const panel = { layer, signal, seek, play, frames: [] };
  (window.replayPanels ??= []).push(panel);
  const output = document.createElement('output');
  const jump = document.createElement('button');
  jump.textContent = '下家のツモへ';
  jump.onclick = () => seek(0, 3);
  const slow = document.createElement('button');
  slow.textContent = 'ゆっくり見る';
  slow.onclick = () => play(.25);
  const stop = document.createElement('button');
  stop.textContent = '一時停止';
  stop.onclick = pause;
  layer.append(output, jump, slow, stop);
  subscribe(frame => {
    panel.frames.push(frame);
    output.textContent = frame.title;
  });
}
