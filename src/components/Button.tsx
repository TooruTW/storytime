import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MathUtils, type Group } from 'three'
import { COLORS } from '../../constants/theme.ts'
import { useProxyButton } from '../hooks/useProxyButton.ts'
import { play } from '../utils/sound.ts'
import { DEPTH, place, RISE } from '../utils/view.ts'
import Block from './Block.tsx'
import Label from './Label.tsx'

const HEIGHT = 0.42

interface Props {
  id?: string
  text: string
  note?: string // 第二行小字
  noteSize?: number
  label?: string // 報讀軟體唸的名稱，按鈕上的字太短時才需要
  x: number
  y: number
  w: number
  h?: number // 按鈕表面在畫面上的高度
  color?: string
  textColor?: string
  size?: number
  disabled?: boolean
  pressed?: boolean // 有開關狀態的按鈕才傳
  onPress: () => void
  children?: ReactNode // 站在按鈕上的東西；有放的話文字會移到前緣
}

// 壓得下去的積木按鈕
export default function Button({ id, text, note, label, x, y, w, h = 0.8, color = COLORS.white, textColor = COLORS.ink, size = 0.32, noteSize = size * 0.62, disabled, pressed, onPress, children }: Props) {
  const cap = useRef<Group>(null)
  const [hover, setHover] = useState(false)
  const [down, setDown] = useState(false)
  const d = h / DEPTH
  const front = children ? d * 0.3 : 0

  function press() {
    if (disabled) return
    play('press')
    onPress()
  }
  const focused = useProxyButton({ id, label: label ?? (note ? `${text}，${note}` : text), x, y: y + 0.2 * RISE, disabled, pressed, onPress: press })

  useEffect(() => {
    document.body.style.cursor = hover && !disabled ? 'pointer' : ''
    return () => void (document.body.style.cursor = '')
  }, [hover, disabled])

  useFrame((_, dt) => {
    const lift = down && !disabled ? -0.2 : pressed ? -0.14 : disabled ? -0.1 : hover || focused ? 0.1 : 0
    cap.current!.position.y = MathUtils.damp(cap.current!.position.y, HEIGHT / 2 + 0.06 + lift, 22, dt)
  })

  return (
    <group
      position={place(x, y)}
      onClick={(e) => { e.stopPropagation(); press() }}
      onPointerDown={() => setDown(true)}
      onPointerUp={() => setDown(false)}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true) }}
      onPointerOut={() => { setHover(false); setDown(false) }}
    >
      <Block size={[w + 0.14, 0.16, d + 0.14]} position-y={0.08} color={focused ? COLORS.blue : COLORS.ink} />
      <group ref={cap} position-y={HEIGHT / 2}>
        <Block size={[w, HEIGHT, d]} color={disabled ? COLORS.grey : pressed ? COLORS.yellow : color} />
        <Label flat text={text} size={size} color={disabled ? '#7d8194' : pressed ? COLORS.ink : textColor} position={[0, HEIGHT / 2 + 0.01, front - (note ? (size * 0.4) / DEPTH : 0)]} />
        {note && <Label flat text={note} size={noteSize} color={disabled ? '#7d8194' : pressed ? COLORS.ink : textColor} position={[0, HEIGHT / 2 + 0.01, front + (size * 0.4 + noteSize * 0.35) / DEPTH]} />}
        <group position={[0, HEIGHT / 2, -d * 0.16]}>{children}</group>
      </group>
    </group>
  )
}
