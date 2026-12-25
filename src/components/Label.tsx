import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { COLORS } from '../../constants/theme.ts'
import type { Vec3 } from '../../constants/models.ts'
import { DEPTH } from '../utils/view.ts'

const PX = 128 // 每個字畫多大，夠大才不會糊
const LINE = 1.25

interface Props {
  text: string
  size?: number // 一個字的寬度
  color?: string
  wrap?: number // 一行最多幾個字
  strike?: boolean // 用紅筆劃掉
  position?: Vec3
  flat?: boolean // 平躺在桌面或按鈕上；會拉長一點，抵消往下看造成的壓扁
}

// 把文字畫成貼圖。用系統字型，不用另外下載中文字型檔。
export default function Label({ text, size = 0.36, color = COLORS.ink, wrap = 99, strike, position, flat }: Props) {
  const { texture, width, height } = useMemo(() => {
    const chars = [...text]
    const count = Math.ceil(chars.length / wrap) || 1
    const per = Math.ceil(chars.length / count) // 平均分到每一行，不會最後剩一個字
    const lines = Array.from({ length: count }, (_, i) => chars.slice(i * per, (i + 1) * per).join(''))
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    const font = `900 ${PX}px "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif`
    ctx.font = font
    canvas.width = Math.ceil(Math.max(...lines.map((l) => ctx.measureText(l).width))) + PX * 0.3
    canvas.height = lines.length * PX * LINE
    ctx.font = font // 改過 canvas 大小後設定會被清掉
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = ctx.strokeStyle = color
    ctx.lineWidth = PX * 0.035 // 描邊讓筆畫粗一點，比較像印在玩具上
    ctx.lineJoin = 'round'
    lines.forEach((l, i) => {
      ctx.fillText(l, canvas.width / 2, (i + 0.54) * PX * LINE)
      if (!/\p{Extended_Pictographic}/u.test(l)) ctx.strokeText(l, canvas.width / 2, (i + 0.54) * PX * LINE) // 表情符號描邊會髒掉
    })
    if (strike) {
      ctx.strokeStyle = COLORS.red
      ctx.lineWidth = PX * 0.13
      ctx.lineCap = 'round'
      lines.forEach((l, i) => {
        const half = ctx.measureText(l).width / 2
        const x = canvas.width / 2
        const y = (i + 0.54) * PX * LINE
        const wave = PX * (i % 2 ? -0.16 : 0.16) // 微微彎曲，每行方向不同，才像手畫的
        ctx.beginPath()
        ctx.moveTo(x - half, y + wave * 0.7)
        ctx.bezierCurveTo(x - half * 0.3, y - wave * 1.4, x + half * 0.3, y + wave * 1.4, x + half, y - wave * 0.7)
        ctx.stroke()
      })
    }
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    return { texture, width: canvas.width / PX, height: canvas.height / PX }
  }, [text, color, wrap, strike])
  useEffect(() => () => texture.dispose(), [texture])

  return (
    <mesh position={position} rotation-x={flat ? -Math.PI / 2 : 0} scale={[width * size, (height * size) / (flat ? DEPTH : 1), 1]} raycast={() => null} renderOrder={1}>
      <planeGeometry />
      <meshBasicMaterial map={texture} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
    </mesh>
  )
}
