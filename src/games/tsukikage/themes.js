// The same dye is used for the rear wall and the binding on the face.
export const finishes = {
  bamboo: ['竹色', '#cc8a39'],
  vermilion: ['朱', '#c35a3f'],
  purple: ['藤色', '#9472bd'],
  ice: ['浅葱', '#458fa3'],
};
const felt = (path, color) => `url('${import.meta.env.BASE_URL}art/${path}.webp') center/100% 100% no-repeat ${color}`;
export const themes = [
  ['lake', '月夜', 'bamboo', felt('brocade-table', '#073336')],
  ['autumn', '紅葉', 'vermilion', felt('tsukikage/momiji', '#502625')],
  ['vine', '藤波', 'purple', felt('tsukikage/fuji', '#32294a')],
  ['snow', '雪明り', 'ice', felt('tsukikage/yuki', '#193449')],
];
