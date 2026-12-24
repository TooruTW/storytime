import { useEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent } from 'react'
import { TOYS } from '../../constants/toys.ts'
import type { NewShape, ShapeKind, Toy as ToyData } from '../../types.ts'
import type { MoveToy, PlayingState, Send } from '../hooks/useGame.ts'

export type Mode = 'move' | 'erase' | ShapeKind

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }

function Shape({ kind, x1, y1, x2, y2, onPointerDown }: NewShape & { onPointerDown?: () => void }) {
  const width = Math.abs(x2 - x1)
  const height = Math.abs(y2 - y1)
  if (kind === 'rect') return <rect x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={width} height={height} rx={4} onPointerDown={onPointerDown} />
  if (kind === 'circle') return <ellipse cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} rx={width / 2} ry={height / 2} onPointerDown={onPointerDown} />
  return <line x1={x1} y1={y1} x2={x2} y2={y2} markerEnd={kind === 'arrow' ? 'url(#head)' : undefined} onPointerDown={onPointerDown} />
}

function Toy({ toy, on, ...props }: { toy: ToyData; on: boolean } & ComponentProps<'g'>) {
  const { icon, name } = TOYS[toy.t]
  return (
    <g
      className={on ? 'toy on' : 'toy'}
      tabIndex={0}
      aria-label={name}
      transform={`translate(${toy.x} ${toy.y}) scale(${toy.held ? 1.2 : 1})`}
      {...props}
    >
      <circle className="ring" r={68} />
      <g transform={`rotate(${toy.r}) scale(${toy.f ? -1 : 1} 1)`}>
        <text className="icon">{icon}</text>
      </g>
      <text className="name" y={86}>{name}</text>
    </g>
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

// 桌面座標固定是 1000 × 600，視窗大小不同的兩個人才會看到同樣的位置
export default function Stage({ state, mode, active, setActive, moveToy, send }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ i: number; dx: number; dy: number }>(null) // 正在拖的玩具
  const [preview, setPreview] = useState<NewShape | null>(null) // 正在畫、還沒放開的圖形
  const { toys, shapes } = state
  const canAct = state.role === 'teller' && state.phase === 'act'

  function point(e: PointerEvent) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse())
  }

  function grab(e: PointerEvent, i: number) {
    if (!canAct || mode !== 'move') return
    const p = point(e)
    drag.current = { i, dx: toys[i].x - p.x, dy: toys[i].y - p.y }
    svg.current!.setPointerCapture(e.pointerId) // 滑鼠跑出桌面也繼續收到事件
    setActive(i)
    moveToy(i, { held: true })
  }

  function startShape(e: PointerEvent) {
    if (!canAct || mode === 'move' || mode === 'erase') return
    const { x, y } = point(e)
    svg.current!.setPointerCapture(e.pointerId)
    setPreview({ kind: mode, x1: x, y1: y, x2: x, y2: y })
  }

  function onPointerMove(e: PointerEvent) {
    const { x, y } = point(e)
    if (drag.current) moveToy(drag.current.i, { x: x + drag.current.dx, y: y + drag.current.dy })
    else if (preview) setPreview({ ...preview, x2: x, y2: y })
  }

  function drop() {
    if (drag.current) moveToy(drag.current.i, { held: false })
    drag.current = null
    if (preview && Math.hypot(preview.x2 - preview.x1, preview.y2 - preview.y1) > 10) send({ type: 'shape', ...preview })
    setPreview(null)
  }

  function onKeyDown(e: KeyboardEvent, i: number) {
    const step = ARROWS[e.key]
    if (!step) return
    e.preventDefault()
    moveToy(i, { x: toys[i].x + step[0], y: toys[i].y + step[1] })
  }

  // React 的 onWheel 不能 preventDefault，頁面會跟著捲，所以自己掛事件
  useEffect(() => {
    const el = svg.current!
    function onWheel(e: WheelEvent) {
      const g = (e.target as Element).closest('.toy')
      if (!g || !canAct) return
      e.preventDefault()
      const i = [...g.parentNode!.children].indexOf(g)
      setActive(i)
      moveToy(i, { r: toys[i].r + Math.sign(e.deltaY) * 15 })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  const look = !canAct ? 'watch' : mode === 'move' ? '' : mode === 'erase' ? 'erase' : 'draw'
  return (
    <svg
      id="stage"
      ref={svg}
      className={look}
      viewBox="0 0 1000 600"
      role="application"
      aria-label="演出的桌面"
      onPointerDown={startShape}
      onPointerMove={onPointerMove}
      onPointerUp={drop}
      onPointerCancel={drop}
    >
      <defs>
        <marker id="head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" />
        </marker>
      </defs>
      <g id="shapes">
        {shapes.map((s) => (
          <Shape key={s.id} {...s} onPointerDown={() => canAct && mode === 'erase' && send({ type: 'erase', id: s.id })} />
        ))}
      </g>
      <g id="preview">{preview && <Shape {...preview} />}</g>
      <g id="toys">
        {toys.map((toy, i) => (
          <Toy
            key={i}
            toy={toy}
            on={canAct && i === active}
            onPointerDown={(e) => grab(e, i)}
            onFocus={() => setActive(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          />
        ))}
      </g>
    </svg>
  )
}
