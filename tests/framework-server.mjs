import { configFor } from '../vite.config.js';
import { createServer } from 'vite';

// Only this mode registers games under tests/games. Never publish its output.
export async function withGames(run, read) {
  const server = await createServer({ ...(read && {configFile:false,...configFor(read)}), mode:'framework', cacheDir:'node_modules/.vite-framework-' + process.pid,
    logLevel:'error', server:{ watch:null, hmr:false, host:'127.0.0.1',port:0 } });
  try {
    await server.listen();
    await run(server.resolvedUrls.local[0]);
  } finally { await server.close(); }
}

// Suspend/resume checks need a turn with 14 tiles, before any CPU can offer
// a call or declare an abortive draw. Pin only the starting seat on a new
// free-play table. The real worker deals the wall and handles all replays.
export async function humanDealer(page) {
  await page.addInitScript(()=>{
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message,...args) {
      if (message?.method === 'start' && message.options && !message.options.modeId && !message.options.resume)
        message = {...message,options:{...message.options,firstDealer:0}};
      return send.call(this,message,...args);
    };
  });
}

export async function finishHand(frame) {
  for (let n = 0; n < 110; n++) {
    const result = await frame.evaluate(async () => {
      const deadline = performance.now()+18000;
      while (performance.now() < deadline) {
        if (document.querySelector('dialog[open] .standings')) return true;
        const selectors = document.querySelector('dialog[open]')
          ? ['[data-score=skip]', '.score-primary[data-action]']
          : ['.opening-skip', '.call-btn.win', '.call-btn[data-action="pass"]', '.hand-tile.drawn[data-action]',
            '.hand-tile[data-action]', '.call-btn[data-action]', '[data-cmd=result]'];
        for (const selector of selectors) {
          const button = [...document.querySelectorAll(selector)].find(el=>el.getClientRects().length &&
            !el.disabled && !el.closest('[inert]') && getComputedStyle(el).visibility !== 'hidden');
          if (button) { button.click(); return false; }
        }
        await new Promise(resolve=>setTimeout(resolve,60));
      }
      throw Error('No playable action: '+document.body.innerText.slice(-200));
    });
    if (result) return;
    await frame.waitForTimeout(150);
  }
  throw Error('Single-hand game did not finish');
}
