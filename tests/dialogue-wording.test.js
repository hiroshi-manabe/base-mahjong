import test from 'node:test';
import assert from 'node:assert/strict';
import base from '../src/games/base/dialogue.json' with { type: 'json' };
import moon from '../src/games/tsukikage/dialogue.json' with { type: 'json' };

// Check the known wording regressions in every slot, including alternatives
// reached only on repeat. New text still needs review in its playing context.
for (const [work, cast] of [['Base',base], ['Tsukikage',moon]]) {
  function exclude(scenes, pattern) {
    for (const [id, script] of Object.entries(cast.lines)) {
      for (const scene of scenes) {
        for (const line of script[scene]) {
          assert.doesNotMatch(line, pattern, `${id} ${scene}「${line}」`);
        }
      }
    }
  }

  test(work + ' shared lines work in sanma, without ura, and on the last discard', () => {
    exclude(['idle', 'call'], /四人|四家|チー/);
    exclude(['riichi', 'chase', 'chased'], /裏|一発|千点.*置/);
    exclude(['idle', 'stall', 'repeat', 'dora', 'drawnDora'], /次もめく|次こそ|次の一枚|もう一巡/);
    exclude(['stall'], /空振り|手が進ま|有効牌|引けない/);
  });

  test(work + ' self-supplied kans and locked reactions have no fresh donor or change of plan', () => {
    exclude(['ankan', 'kakan'], /もら|いただ|ちょうだい|お借り|拝借/);
    exclude(['ankan', 'north', 'chased', 'lockedDora', 'doraTaken'],
      /形を変え|予定を変え|手放す勇気|この一打で|切ろう|切ります/);
  });

  test(work + ' bonus comments avoid inferring a score or who supplied the red five', () => {
    exclude(['doraPon', 'doraTaken', 'redPon', 'kanDora'], /翻|満貫|跳満|倍満|役満|千点/);
    exclude(['redPon'], /赤をもら|赤をいただ|その赤|赤を出し/);
  });
}
