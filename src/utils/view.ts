// 固定視角的座標換算。畫面永遠是 16 × 9 單位，中心是 (0, 0)。
// 鏡頭從正前方往下看 PITCH 度，而且沒有透視，所以東西放遠放近，寬度都不變。
import type { RootState } from '@react-three/fiber'
import { Vector3, type Object3D } from 'three'
import type { Vec3 } from '../../constants/models.ts'

export const VIEW = { width: 16, height: 9 }
export const PITCH = (42 * Math.PI) / 180
export const RISE = Math.cos(PITCH) // 往上抬 1 單位，在畫面上會上移多少
export const DEPTH = Math.sin(PITCH) // 往後推 1 單位，在畫面上會上移多少
export const CAMERA: Vec3 = [0, 30 * DEPTH, 30 * RISE]
export const FACE_CAMERA = Math.PI / 2 - PITCH // 平躺的東西轉這個角度，就會正對鏡頭

// 畫面座標 → 地板上的 3D 位置。height 是離地高度，抬高後在畫面上仍落在 (x, y)
export const place = (x: number, y: number, height = 0): Vec3 => [x, height, (height * RISE - y) / DEPTH]

type Screen = Pick<RootState, 'camera' | 'size'>
// 東西要從多高掉下來，起點才會在螢幕外。y 是落點的畫面座標。
// 視窗比 16:9 高時看得到更上面，所以要照實際視窗算
export const dropHeight = (y: number, { camera, size }: Screen) => Math.max(8, (size.height / camera.zoom / 2 - y + 1) / RISE)

export function aboveScreen(object: Object3D, screen: Screen): number {
  const p = object.getWorldPosition(new Vector3())
  return dropHeight(p.y * RISE - p.z * DEPTH, screen)
}
