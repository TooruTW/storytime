import { useThree } from '@react-three/fiber'
import { CapsuleCollider, ConvexHullCollider, CuboidCollider, CylinderCollider, interactionGroups, Physics, RigidBody, useAfterPhysicsStep, useBeforePhysicsStep, type RapierRigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { MODELS, type Vec3 } from '../../constants/models.ts'
import { TOYS } from '../../constants/toys.ts'
import { knock } from '../utils/sound.ts'
import { CAMERA, dropHeight, FACE_CAMERA, place } from '../utils/view.ts'
import ToyModel, { GEOMETRY } from './ToyModel.tsx'

const LINE = -0.35 // 玩具大約落在畫面的這個高度
const GAP = 1.7
// 起始傾斜和旋轉的上限（弧度）。這組數字離線模擬過，平均約一半站著；調大會更容易倒
const TILT = 0.55
const SPIN = 1.4
const GRAVITY = -30
const MIN_HIT = 1.5 // 比這輕的碰撞不出聲
const MAX_HIT = 18 // 這麼重就是最大聲
const MAX_PUSH = 20 // 滑鼠甩再快，撥玩具的速度也不超過這個，不然會把玩具打飛
const POLE = 4 // 滑鼠那根棒子的一半長度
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

// 滑鼠或手指：一根看不見的棒子，從游標沿著視線插到地板，所以畫面上碰到哪裡就撥到哪裡。
// 用有重量的物體去追游標，不直接搬過去，玩具被夾在牆邊時才不會被硬擠出牆外
function Finger() {
  const body = useRef<RapierRigidBody>(null)
  const touching = useRef(false)
  const { gl, pointer, camera, size } = useThree()
  useEffect(() => {
    const el = gl.domElement
    const on = () => { touching.current = true }
    const off = () => { touching.current = false } // 滑鼠離開視窗、手指放開
    el.addEventListener('pointermove', on)
    el.addEventListener('pointerdown', on)
    el.addEventListener('pointerleave', off)
    return () => {
      el.removeEventListener('pointermove', on)
      el.removeEventListener('pointerdown', on)
      el.removeEventListener('pointerleave', off)
    }
  }, [gl])
  useBeforePhysicsStep((world) => {
    const b = body.current
    if (!b) return
    if (!touching.current) return b.setEnabled(false)
    const goal = new Vector3(...place((pointer.x * size.width) / 2 / camera.zoom, (pointer.y * size.height) / 2 / camera.zoom))
    goal.addScaledVector(new Vector3(...CAMERA).normalize(), POLE)
    if (!b.isEnabled()) {
      b.setEnabled(true)
      b.setTranslation(goal, true) // 剛碰到畫面，直接出現在那裡，不要從舊位置掃過來
    }
    b.setLinvel(goal.sub(b.translation()).divideScalar(world.timestep).clampLength(0, MAX_PUSH), true)
  })
  return (
    <RigidBody ref={body} colliders={false} ccd gravityScale={0} lockRotations rotation={[FACE_CAMERA, 0, 0]} position={[0, -50, 0]}>
      <CapsuleCollider args={[POLE, 0.2]} mass={1} friction={0.2} collisionGroups={interactionGroups(1, 0)} />
    </RigidBody>
  )
}

// 首頁的玩具，用物理引擎真的掉下來。只有首頁會載入這個檔案
export default function ToyPile({ toys }: { toys: number[] }) {
  return (
    <Physics gravity={[0, GRAVITY, 0]}>
      {WALLS.map(([position, half], i) => <CuboidCollider key={i} position={position} args={half} friction={0.9} collisionGroups={interactionGroups(2)} />)}
      {toys.map((t, i) => <FallingToy key={t} t={t} x={(i - (toys.length - 1) / 2) * GAP} order={i} />)}
      <Finger />
    </Physics>
  )
}
