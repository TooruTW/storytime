// 桌面座標：server 用 1000 × 600，換成 3D 是 10 × 6，中心對齊桌子中央
import { DEPTH, place, RISE } from './view.ts'

const CENTER = { x: -2.4, y: 0.1 }
const TOP = 0.3 // 桌面高度
export const TABLE = place(CENTER.x, CENTER.y, TOP)

export const toLocal = (x: number, y: number) => ({ x: x / 100 - 5, z: y / 100 - 3 })
export const toServer = (x: number, z: number) => ({ x: (x - TABLE[0] + 5) * 100, y: (z - TABLE[2] + 3) * 100 })
// 桌上某一點（離桌面 height 高）在畫面上的位置
export const screenOnTable = (x: number, z: number, height = 0) => ({ x: CENTER.x + x, y: CENTER.y - z * DEPTH + height * RISE })
