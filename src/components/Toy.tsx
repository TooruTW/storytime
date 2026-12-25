import { useFrame } from '@react-three/fiber'
import { useRef, type ReactNode } from 'react'
import { MathUtils, type Group } from 'three'
import { TOYS } from '../../constants/toys.ts'
import { COLORS } from '../../constants/theme.ts'
import { play } from '../utils/sound.ts'
import { aboveScreen } from '../utils/view.ts'
import Label from './Label.tsx'
import ToyModel from './ToyModel.tsx'

const LOOK_SPEED = 1.9 // 左右看的快慢，來回一趟約 3.3 秒

interface Props {
  t: number
  x: number
  z: number
  scale?: number
  turn?: number // 度
  lying?: boolean
  tilt?: number // 頭頂往後倒幾度，臉會仰起來對著鏡頭
  look?: number // 慢慢左右轉，給人看兩側，最多轉幾度
  lift?: number // 離桌面多高
  ring?: boolean
  hop?: boolean // 開心地跳
  delay?: number // 晚幾秒掉下來
  children?: ReactNode
}

// 會動的玩具：從天上掉下來、被拿起來、移動時身體會往反方向晃，像布偶一樣
export default function Toy({ t, x, z, scale = 1, turn = 0, lying, tilt = 0, look = 0, lift = 0, ring, hop, delay = 0, children }: Props) {
  const root = useRef<Group>(null)
  const body = useRef<Group>(null)
  const model = useRef<Group>(null)
  const looking = useRef(0) // 已經看了多久，每次拿起來都從正面開始
  const move = useRef({ y: 0, speed: 0, wait: delay, started: false, landed: false })

  useFrame((three, frame) => {
    const dt = Math.min(frame, 0.033)
    const m = move.current
    const g = root.current!
    const b = body.current!
    if ((m.wait -= dt) > 0) return
    if (!m.started) {
      m.started = true
      m.y = aboveScreen(g, three)
      b.visible = true
    }

    const oldX = g.position.x
    const oldZ = g.position.z
    g.position.x = MathUtils.damp(oldX, x, 24, dt)
    g.position.z = MathUtils.damp(oldZ, z, 24, dt)

    // 高度用彈簧，拿起和放下都有彈性
    const goal = lift + (hop ? Math.abs(Math.sin(three.clock.elapsedTime * 6 + t)) * 0.45 : 0)
    m.speed += ((goal - m.y) * 260 - m.speed * 17) * dt
    m.y += m.speed * dt
    if (m.y < 0) {
      if (!m.landed) play('drop')
      m.y = 0
      m.speed *= -0.3
      m.landed = true
    }
    b.position.y = m.y + (lying ? 0.32 * scale : 0)

    const sway = (v: number) => MathUtils.clamp(v * 0.07, -0.5, 0.5)
    b.rotation.z = MathUtils.damp(b.rotation.z, sway((g.position.x - oldX) / dt), 12, dt)
    b.rotation.x = MathUtils.damp(b.rotation.x, (lying ? -Math.PI / 2 : -MathUtils.degToRad(tilt)) - sway((g.position.z - oldZ) / dt), 12, dt)
    // 兩層 sin：轉過正面時快，到左右兩側時慢下來停一下
    looking.current = look ? looking.current + dt : 0
    const side = Math.sin((Math.PI / 2) * Math.sin(looking.current * LOOK_SPEED))
    model.current!.rotation.y = MathUtils.damp(model.current!.rotation.y, MathUtils.degToRad(look) * side, 10, dt)
    // 走最短的方向轉過去，不會從 350 度倒轉回 0 度
    const angle = MathUtils.degToRad(turn) - b.rotation.y
    b.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-14 * dt))
  })

  return (
    <group ref={root} position={[x, 0, z]}>
      <group ref={body} visible={false} rotation-order="YXZ" scale={scale}>
        <group ref={model}>
          <ToyModel t={t} />
        </group>
      </group>
      {ring && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.03} raycast={() => null}>
          <torusGeometry args={[0.68 * scale, 0.05, 12, 48]} />
          <meshStandardMaterial color={COLORS.yellow} />
        </mesh>
      )}
      <Label flat text={TOYS[t]} size={0.24} position={[0, 0.02, 0.62 * scale + 0.26]} />
      {children}
    </group>
  )
}
