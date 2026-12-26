const seat = ['あなた', '下家', '対面', '上家']
export default function commentary({ data, caption, tileName }) {
  caption(seat[data.player] + '、' + tileName(data.tile) + 'を切りました')
}
