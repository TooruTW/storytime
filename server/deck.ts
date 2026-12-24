import { randomInt } from 'node:crypto'
import { HEROES, IDEAS, PLOTS, TALES } from '../constants/topics.ts'

export type Level = 1 | 2 | 3

// 主角不跟自己演對手戲，例如排除「龍騎龍上班」
const SCENES = HEROES.flatMap((hero) =>
  PLOTS.filter((plot) => !plot.includes(hero)).map((plot) => ({ hero, plot })),
)
const THEMES = { 2: Object.values(TALES), 3: Object.values(IDEAS) }

export const DECK: Record<Level, string[]> = {
  1: SCENES.map((c) => c.hero + c.plot),
  2: THEMES[2].flat(),
  3: THEMES[3].flat(),
}

export function shuffle<T>(items: Iterable<T>): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// level 1～3，越後面越抽象。只從少數主角或主題抽，讓卡片彼此相近，猜的人才要認真看。
export function drawCards(level: Level, n: number): string[] {
  if (level !== 1) return shuffle(shuffle(THEMES[level]).slice(0, 3).flat()).slice(0, n)
  const heroes = shuffle(HEROES).slice(0, 4)
  const plots = shuffle(PLOTS).slice(0, 5)
  const pool = SCENES.filter((c) => heroes.includes(c.hero) && plots.includes(c.plot))
  return pool.length < n ? drawCards(level, n) : shuffle(pool).slice(0, n).map((c) => c.hero + c.plot)
}
