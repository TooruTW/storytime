import { randomInt } from 'node:crypto'

// 第 1 題：具體情境＝主角 × 情節。主角都在玩具箱裡，所以每一句都演得出來。
const HEROES = '公主 國王 騎士 巫師 鬼 機器人 警察 龍 貓 熊'.split(' ')
const PLOTS = `騎馬逃婚 騎龍上班 偷吃蛋糕 偷走戒指 半夜偷吃雞腿 在城堡開派對 被雞追著跑
被熊追到樹上 在樹上睡著了 吃了毒蘑菇 把鑰匙弄丟了 被鎖在城堡外面 拆炸彈失敗 收到炸彈當禮物
收到一條魚當禮物 用氣球飛到月亮上 開車去月亮 開車撞到樹 求婚被拒絕 向貓求婚 幫龍過生日
跟龍搶錢 跟熊踢足球 教雞踢足球 把足球踢進城堡 把戒指吞下肚 把手機掉進水裡 講電話講到睡著
跟鬼自拍 變成一條魚 把國王變成雞 把蛋糕砸在別人臉上 為了蘋果打架 用蘋果換到一座城堡
偷開警察的車 搶錢之後騎馬逃跑 把錢埋在樹下 在樹下挖到一袋錢 釣魚釣到手機 抱著熊跳舞
餵龍吃雞腿 對著月亮唱歌 假裝成寶寶混進城堡 跟貓搶魚 把雞全部放走 送寶寶一顆氣球`.split(/\s+/)

const SCENES = HEROES.flatMap((hero) =>
  PLOTS.filter((plot) => !plot.includes(hero)).map((plot) => ({ hero, plot })),
)

export function shuffle<T>(items: Iterable<T>): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 第 2 題：有畫面，但要轉個彎。每行一個主題。
const TALES = `守株待兔 畫蛇添足 亡羊補牢 狐假虎威 對牛彈琴 井底之蛙 掩耳盜鈴 刻舟求劍 拔苗助長 杯弓蛇影 螳臂擋車 騎虎難下
灰姑娘 白雪公主 小紅帽 三隻小豬 醜小鴨 國王的新衣 龜兔賽跑 放羊的孩子 傑克與魔豆 睡美人 糖果屋 美女與野獸
塞車 失眠 減肥失敗 上班遲到 忘記帶鑰匙 手機沒電 排隊排很久 迷路 搬家 被放鴿子 睡過頭 錢包不見了
暗戀 分手 吃醋 遠距離戀愛 一見鍾情 三角戀 相親 復合 告白失敗 結婚紀念日 私奔 冷戰
畢業 退休 升職 中樂透 破產 離家出走 選舉 罷工 搶銀行 越獄 臥底 綁架勒索`

// 第 3 題：根本不是故事的概念。
const IDEAS = `萬有引力 光合作用 磁力 慣性 摩擦力 浮力 黑洞 進化論 溫室效應 相對論 食物鏈 蝴蝶效應
通貨膨脹 供需法則 複利 壟斷 貸款 保險 稅金 股市崩盤 貧富差距 以物易物 投資風險 廣告
民主 獨裁 革命 戰爭 和平 殖民 法律 階級 外交 言論自由 移民 官僚
時間 命運 永恆 自由 真理 輪迴 存在 因果 巧合 無限 夢想 死亡
忌妒 孤獨 後悔 信任 背叛 希望 貪心 勇氣 尷尬 懷念 焦慮 罪惡感
雲端 病毒 防火牆 密碼 人工智慧 演算法 網路霸凌 備份 當機 洗版 虛擬實境 假新聞`

export type Level = 1 | 2 | 3

const themes = (text: string) => text.split('\n').map((line) => line.split(' '))
const THEMES = { 2: themes(TALES), 3: themes(IDEAS) }

export const DECK: Record<Level, string[]> = {
  1: SCENES.map((c) => c.hero + c.plot),
  2: THEMES[2].flat(),
  3: THEMES[3].flat(),
}

// level 1～3，越後面越抽象。只從少數主角或主題抽，讓卡片彼此相近，猜的人才要認真看。
export function drawCards(level: Level, n: number): string[] {
  if (level !== 1) return shuffle(shuffle(THEMES[level]).slice(0, 3).flat()).slice(0, n)
  const heroes = shuffle(HEROES).slice(0, 4)
  const plots = shuffle(PLOTS).slice(0, 5)
  const pool = SCENES.filter((c) => heroes.includes(c.hero) && plots.includes(c.plot))
  return pool.length < n ? drawCards(level, n) : shuffle(pool).slice(0, n).map((c) => c.hero + c.plot)
}
