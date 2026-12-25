import { useThree } from '@react-three/fiber'
import { ConvexHullCollider, CuboidCollider, CylinderCollider, Physics, RigidBody, useAfterPhysicsStep, type RapierRigidBody } from '@react-three/rapier'
import { useMemo, useRef, useState } from 'react'
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { MODELS, type Vec3 } from '../../constants/models.ts'
import { TOYS } from '../../constants/toys.ts'
import { knock } from '../utils/sound.ts'
import { dropHeight, place } from '../utils/view.ts'
import ToyModel, { GEOMETRY } from './ToyModel.tsx'

const LINE = -0.35 // 玩具大約落在畫面的這個高度
const GAP = 1.7
// 起始傾斜和旋轉的上限（弧度）。這組數字離線模擬過，平均約一半站著；調大會更容易倒
const TILT = 0.55
const SPIN = 1.4
const GRAVITY = -30
const MIN_HIT = 1.5 // 比這輕的碰撞不出聲
const MAX_HIT = 18 // 這麼重就是最大聲
// 看不見的牆，擋住玩具不要滾去撞標題、蓋到文字。[中心, 半邊長]
const WALLS: [Vec3, Vec3][] = [
  [[0, -0.5, 0], [30, 0.5, 30]], // 地板
  [[0, 20, -2.5], [30, 20, 1]],
  [[0, 20, 2.9], [30, 20, 1]],
  [[-8.2, 20, 0], [1, 20, 30]],
  [[8.2, 20, 0], [1, 20, 30]],
]

// 碰撞外形：把玩具所有零件的頂點收集起來，讓 Rapier 包成一個凸殼
function hullPoints(t: number) {
  const points: number[] = []
  const v = new Vector3()
  for (const [geo, , position, scale, rotation = [0, 0, 0]] of MODELS[TOYS[t]]) {
    const size = typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale)
    const matrix = new Matrix4().compose(new Vector3(...position), new Quaternion().setFromEuler(new Euler(...rotation)), size)
    const vertices = GEOMETRY[geo].getAttribute('position')
    for (let i = 0; i < vertices.count; i++) points.push(...v.fromBufferAttribute(vertices, i).applyMatrix4(matrix).toArray())
  }
  return new Float32Array(points)
}

const random = (max: number) => (Math.random() * 2 - 1) * max

function FallingToy({ t, x, order }: { t: number; x: number; order: number }) {
  const points = useMemo(() => hullPoints(t), [t])
  const three = useThree()
  // 只在出現時決定一次：起始角度和旋轉都隨機，落地後站著或倒下交給物理決定
  const [start] = useState(() => {
    const [px, , z] = place(x, LINE)
    return {
      position: [px, dropHeight(LINE, three) + order * 0.9, z] as Vec3,
      rotation: [random(TILT), random(0.6), random(TILT)] as Vec3,
      angularVelocity: [random(SPIN), random(1.5), random(SPIN)] as Vec3,
    }
  })
  // 撞擊＝速度在一步之內突然改變（扣掉重力本來就會加的）。倒下時拍到地板也算，那時沒有新的碰撞事件
  const body = useRef<RapierRigidBody>(null)
  const last = useRef({ v: new Vector3(), spin: new Vector3(...start.angularVelocity), quietUntil: performance.now() + 200 }) // 剛出現時套用起始旋轉不算撞擊
  const [pitch] = useState(() => 0.8 + Math.random() * 0.5) // 每個玩具音高不同
  useAfterPhysicsStep((world) => {
    if (!body.current) return
    const { v, spin } = last.current
    const nextV = new Vector3().copy(body.current.linvel())
    const nextSpin = new Vector3().copy(body.current.angvel())
    v.y += GRAVITY * world.timestep
    const hit = v.distanceTo(nextV) + spin.distanceTo(nextSpin) * 0.5
    last.current.v = nextV
    last.current.spin = nextSpin
    if (hit < MIN_HIT || performance.now() < last.current.quietUntil) return
    last.current.quietUntil = performance.now() + 70 // 同一下撞擊會分成好幾步，只響一次
    knock(Math.min(1, hit / MAX_HIT), pitch * (0.96 + Math.random() * 0.08))
  })
  return (
    <RigidBody ref={body} {...start} colliders={false} ccd friction={0.9} restitution={0.15} angularDamping={1}>
      <ConvexHullCollider args={[points]} />
      {/* 看不見的平底配重，像不倒翁一樣，不然頭重腳輕幾乎全倒 */}
      <CylinderCollider args={[0.04, 0.36]} position={[0, 0.04, 0]} density={20} />
      <ToyModel t={t} />
    </RigidBody>
  )
}

// 首頁的玩具，用物理引擎真的掉下來。只有首頁會載入這個檔案
export default function ToyPile({ toys }: { toys: number[] }) {
  return (
    <Physics gravity={[0, GRAVITY, 0]}>
      {WALLS.map(([position, half], i) => <CuboidCollider key={i} position={position} args={half} friction={0.9} />)}
      {toys.map((t, i) => <FallingToy key={t} t={t} x={(i - (toys.length - 1) / 2) * GAP} order={i} />)}
    </Physics>
  )
}
