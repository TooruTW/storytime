// server 和 React 共用。emoji 只用 Windows 10 字型有的。
const list = {
  人物: '👸公主 👑國王 🛡️騎士 🧙巫師 👻鬼 🤖機器人 👶寶寶 👮警察',
  動物: '🐴馬 🐉龍 🐱貓 🐔雞 🐟魚 🐻熊',
  食物: '🍎蘋果 🎂蛋糕 🍗雞腿 🍄蘑菇',
  物品: '💍戒指 🔑鑰匙 💣炸彈 🎁禮物 💰錢袋 📱手機 ⚽足球 🎈氣球',
  場景: '🏰城堡 🌲樹 🚗車 🌙月亮',
}
export const TOYS = Object.entries(list).flatMap(([kind, s]) =>
  s.split(' ').map((x) => {
    const [, icon, name] = x.match(/^(\P{Script=Han}+)(.+)$/u)!
    return { kind, icon, name }
  }),
)
