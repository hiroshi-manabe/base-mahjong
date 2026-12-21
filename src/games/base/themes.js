// Each preset owns the cloth and default tile finish. The back
// can also be chosen independently, without changing any face artwork.
export const finishes = {
  bamboo: ['竹色', '#cc8a39'],
  sky: ['空色', '#458cc9'],
  jade: ['翡翠', '#2caa86'],
  plum: ['紅梅', '#cf5b75'],
};
export const themes = [
  ['green', '若竹', 'bamboo', 'radial-gradient(ellipse at center,#196453,#09372f)'],
  ['blue', '青海', 'sky', 'repeating-radial-gradient(ellipse at bottom,#c7e3ff0b 0 1px,transparent 2px 12px) 0 0/66px 33px,radial-gradient(ellipse,#205582,#102c4a)'],
  ['ink', '墨', 'jade', 'repeating-linear-gradient(45deg,#ffffff06 0 1px,transparent 1px 6px),radial-gradient(ellipse,#394550,#171e27)'],
  ['violet', '紫苑', 'plum', 'repeating-linear-gradient(60deg,#ffe2ff0a 0 1px,transparent 1px 28px),repeating-linear-gradient(-60deg,#ffe2ff0a 0 1px,transparent 1px 28px),radial-gradient(ellipse,#634569,#311e41)'],
];
