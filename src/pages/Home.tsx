import { lazy, useEffect, useState, type ComponentType } from 'react'
import { COLORS } from '../../constants/theme.ts'
import Button from '../components/Button.tsx'
import Corner from '../components/Corner.tsx'
import Label from '../components/Label.tsx'
import { DropIn, LetterBlock } from '../components/Sign.tsx'
import type { Send } from '../hooks/useGame.ts'
import { canPlay, isMuted, play } from '../utils/sound.ts'
import { place } from '../utils/view.ts'

// 物理引擎很大，只有首頁載入。載好之前整個首頁先不出現，由 App 的 Suspense 顯示載入動畫。
// 載入失敗就不顯示玩具，還是能開房間玩
const ToyPile = lazy<ComponentType<{ toys: number[] }>>(() => import('../components/ToyPile.tsx').catch(() => ({ default: () => null })))

const TITLE = [...'玩具劇場']
const PALETTE = [COLORS.red, COLORS.yellow, COLORS.blue, COLORS.green]
const PARADE = [2, 9, 0, 26, 3, 11, 5] // 騎士、龍、公主、城堡、巫師、雞、機器人

// 房號用看不見的 <input> 打字（在 App.tsx），這裡只負責把數字畫成積木
export default function Home({ code, send }: { code: string; send: Send }) {
  // 瀏覽器規定使用者碰過頁面才能出聲，所以玩具等第一次點擊或按鍵才掉下來。開靜音就不用等
  const [poured, setPoured] = useState(() => isMuted() || canPlay())
  useEffect(() => {
    if (poured) return
    const pour = () => {
      if (!isMuted() && !canPlay()) return // 例如按 Esc 不算碰過頁面
      play('press')
      setPoured(true)
    }
    window.addEventListener('click', pour)
    window.addEventListener('keydown', pour)
    return () => {
      window.removeEventListener('click', pour)
      window.removeEventListener('keydown', pour)
    }
  }, [poured])
  return (
    <>
      <Corner />
      {TITLE.map((text, i) => (
        <DropIn key={text} position={place(-2.85 + i * 1.9, 1.85)} delay={i * 0.12}>
          <LetterBlock text={text} size={1.6} position={[0, 0, 0]} color={PALETTE[i]} turn={[0.06, -0.04, 0.03, -0.07][i]} />
        </DropIn>
      ))}
      <ToyPile toys={poured ? PARADE : []} />
      {!poured && <Label flat text="點一下，把玩具倒出來" size={0.42} position={place(0, -0.3)} />}
      <Label flat text="一個人用玩具演，不能說話。另一個人猜他在演什麼。" size={0.3} position={place(0, -1.75)} />
      <Button id="create" text="開新房間" x={-4.3} y={-3.2} w={4.4} h={1} size={0.52} color={COLORS.red} textColor={COLORS.white} onPress={() => send({ type: 'create' })} />
      <Label flat text="輸入朋友的房號" size={0.24} position={place(1.45, -2.32)} />
      <group onClick={() => document.getElementById('code')?.focus()}>
        {[0, 1, 2, 3].map((i) => (
          <LetterBlock key={i} text={code[i] ?? ''} size={0.86} position={place(i * 0.96, -3.6)} color={i === code.length ? COLORS.yellow : COLORS.blue} />
        ))}
      </group>
      <Button id="join" text="加入" x={5.3} y={-3.2} w={2.6} h={1} size={0.46} disabled={code.length !== 4} onPress={() => send({ type: 'join', code })} />
    </>
  )
}
