import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { MathUtils, type Group } from 'three'
import { TOYS } from '../../constants/toys.ts'
import { PITCH } from '../utils/view.ts'
import Button from './Button.tsx'
import ToyModel from './ToyModel.tsx'
import World from './World.tsx'

const KEYS: Record<string, [number, number]> = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }
interface Angle {
  turn: number // 左右轉（弧度）
  tip: number // 前後倒，0 是正面平視
}

function BigToy({ t, goal }: { t: number; goal: RefObject<Angle> }) {
  const ref = useRef<Group>(null)
  useFrame((_, dt) => {
    const g = ref.current!
    g.scale.setScalar(MathUtils.damp(g.scale.x, 4, 9, dt))
    g.rotation.x = MathUtils.damp(g.rotation.x, goal.current.tip - PITCH, 14, dt)
    g.rotation.y = MathUtils.damp(g.rotation.y, goal.current.turn, 14, dt)
  })
  return (
    <group ref={ref} scale={1}>
      <group position-y={-0.7}>
        <ToyModel t={t} />
      </group>
    </group>
  )
}

// 放大看一個玩具，拖曳可以轉。疊在原本畫面上的另一個 3D 畫面，後面的霧化由 CSS 做。
// 用 <dialog>：按 Esc 離開、鍵盤選不到後面的東西，瀏覽器都會處理
export default function Viewer({ t, onClose }: { t: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const goal = useRef<Angle>({ turn: -0.45, tip: 0.3 })
  const last = useRef({ x: 0, y: 0 })
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  function rotate(dx: number, dy: number) {
    goal.current.turn += dx * 0.01
    goal.current.tip = MathUtils.clamp(goal.current.tip + dy * 0.01, -Math.PI / 2, Math.PI / 2) // 最多看到正上方和正下方
  }
  return (
    <dialog
      ref={dialog}
      id="viewer"
      aria-label={`${TOYS[t]}，拖曳或按方向鍵轉動`}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onKeyDown={(e) => KEYS[e.key] && rotate(...KEYS[e.key])}
      onPointerDown={(e) => (last.current = { x: e.clientX, y: e.clientY })}
      onPointerMove={(e) => {
        if (!(e.buttons & 1)) return
        rotate(e.clientX - last.current.x, e.clientY - last.current.y)
        last.current = { x: e.clientX, y: e.clientY }
      }}
    >
      <button className="hidden" onClick={onClose}>關閉</button>
      <World overlay>
        <BigToy t={t} goal={goal} />
        <Button id="closeViewer" text="✕" label="關閉" x={7.2} y={3.75} w={0.95} h={0.6} size={0.36} onPress={onClose} />
      </World>
    </dialog>
  )
}
