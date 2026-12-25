import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import { FACING, TOYS } from '../../constants/toys.ts'
import type { NewShape, ShapeKind, Toy as ToyData } from '../../types.ts'
import type { MoveToy, PlayingState, Send } from '../hooks/useGame.ts'
import { useProxyButton } from '../hooks/useProxyButton.ts'
import { screenOnTable, TABLE, toLocal, toServer } from '../utils/table.ts'
import ShapeMesh from './ShapeMesh.tsx'
import Toy from './Toy.tsx'

export type Mode = 'move' | 'erase' | ShapeKind

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }
const tablePlane = new Plane(new Vector3(0, 1, 0), -TABLE[1])

interface PuppetProps {
  toy: ToyData
  i: number
  mine: boolean
  active: boolean
  hop: boolean
  moveToy: MoveToy
  setActive: (i: number) => void
  onGrab: (e: ThreeEvent<PointerEvent>, i: number) => void
}
function Puppet({ toy, i, mine, active, hop, moveToy, setActive, onGrab }: PuppetProps) {
  const { x, z } = toLocal(toy.x, toy.y)
  const focused = useProxyButton({
    id: `puppet-${i}`,
    label: `${TOYS[toy.t]}，用方向鍵移動`,
    ...screenOnTable(x, z, 0.5),
    disabled: !mine,
    onPress: () => setActive(i),
    onKey(key) {
      const step = ARROWS[key]
      if (!step) return false
      setActive(i)
      moveToy(i, { x: toy.x + step[0], y: toy.y + step[1] })
      return true
    },
  })
  return (
    <group
      onPointerDown={(e) => onGrab(e, i)}
      onWheel={(e) => {
        if (!mine) return
        e.stopPropagation()
        setActive(i)
        moveToy(i, { r: toy.r + Math.sign(e.deltaY) * 15 })
      }}
    >
      <Toy t={toy.t} x={x} z={z} turn={toy.r - FACING[toy.t]} lying={toy.f} lift={mine || !hop ? (toy.held ? 0.6 : 0) : 0} ring={mine && (active || focused)} hop={hop} delay={i * 0.1} />
    </group>
  )
}

interface Props {
  state: PlayingState
  mode: Mode
  active: number
  setActive: (i: number) => void
  moveToy: MoveToy
  send: Send
}

export default function Stage({ state, mode, active, setActive, moveToy, send }: Props) {
  const { camera, gl } = useThree()
  const drag = useRef<{ i: number; dx: number; dy: number }>(null) // 正在拖的玩具
  const [preview, setPreview] = useState<NewShape | null>(null) // 正在畫、還沒放開的圖形
  const { toys, shapes } = state
  const canAct = state.role === 'teller' && state.phase === 'act'
  const cheering = state.phase === 'reveal' && Boolean(state.history.at(-1)?.ok)

  // 滑鼠位置 → 桌面座標（1000 × 600）
  function point(e: PointerEvent) {
    const box = gl.domElement.getBoundingClientRect()
    const mouse = new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2)
    const ray = new Raycaster()
    ray.setFromCamera(mouse, camera)
    const hit = ray.ray.intersectPlane(tablePlane, new Vector3())!
    return toServer(hit.x, hit.z)
  }

  function grab(e: ThreeEvent<PointerEvent>, i: number) {
    if (!canAct || mode !== 'move') return
    e.stopPropagation()
    const p = point(e.nativeEvent)
    drag.current = { i, dx: toys[i].x - p.x, dy: toys[i].y - p.y }
    gl.domElement.setPointerCapture(e.pointerId) // 滑鼠跑出視窗也繼續收到事件
    setActive(i)
    moveToy(i, { held: true })
  }

  function startShape(e: ThreeEvent<PointerEvent>) {
    if (!canAct || mode === 'move' || mode === 'erase') return
    const { x, y } = point(e.nativeEvent)
    gl.domElement.setPointerCapture(e.pointerId)
    setPreview({ kind: mode, x1: x, y1: y, x2: x, y2: y })
  }

  // 拖曳會離開玩具本身，所以移動和放開要在整個畫布上聽
  useEffect(() => {
    function onMove(e: PointerEvent) {
      if (!drag.current && !preview) return
      const { x, y } = point(e)
      if (drag.current) moveToy(drag.current.i, { x: x + drag.current.dx, y: y + drag.current.dy })
      else if (preview) setPreview({ ...preview, x2: x, y2: y })
    }
    function drop() {
      if (drag.current) moveToy(drag.current.i, { held: false })
      drag.current = null
      if (preview && Math.hypot(preview.x2 - preview.x1, preview.y2 - preview.y1) > 10) send({ type: 'shape', ...preview })
      if (preview) setPreview(null)
    }
    const el = gl.domElement
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', drop)
    el.addEventListener('pointercancel', drop)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', drop)
      el.removeEventListener('pointercancel', drop)
    }
  })

  return (
    <group position={TABLE}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.005} onPointerDown={startShape}>
        <planeGeometry args={[10.8, 6.8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {shapes.map((s) => <ShapeMesh key={s.id} shape={s} onErase={canAct && mode === 'erase' ? () => send({ type: 'erase', id: s.id }) : undefined} />)}
      {preview && <ShapeMesh shape={preview} />}
      {toys.map((toy, i) => (
        <Puppet key={`${i}-${toy.t}`} toy={state.phase === 'act' ? toy : { ...toy, held: false }} i={i} mine={canAct} active={i === active} hop={cheering} moveToy={moveToy} setActive={setActive} onGrab={grab} />
      ))}
    </group>
  )
}
