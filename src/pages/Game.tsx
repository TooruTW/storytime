import { useEffect, useState } from 'react'
import type { ToolName } from '../../types.ts'
import { COLORS } from '../../constants/theme.ts'
import Block from '../components/Block.tsx'
import Button from '../components/Button.tsx'
import Cards from '../components/Cards.tsx'
import Clock from '../components/Clock.tsx'
import Confetti from '../components/Confetti.tsx'
import Corner from '../components/Corner.tsx'
import ShakingBox from '../components/ShakingBox.tsx'
import { Sign } from '../components/Sign.tsx'
import Stage, { type Mode } from '../components/Stage.tsx'
import { PickToys, SwapToys } from '../components/ToyGrid.tsx'
import type { MoveToy, PlayingState, Send } from '../hooks/useGame.ts'
import { play } from '../utils/sound.ts'
import { TABLE } from '../utils/table.ts'
import { place } from '../utils/view.ts'

const MODES: [Mode, string][] = [['move', '拿玩具'], ['line', '直線'], ['arrow', '箭頭'], ['rect', '方塊'], ['circle', '圓形'], ['erase', '擦掉']]
// 排成鍵盤方向鍵的樣子。r 的意思見 constants/toys.ts 的 FACING
const FACES = [
  { id: 'up', text: '上', r: 180, x: 3.6, y: -3.42 },
  { id: 'left', text: '左', r: 270, x: 2.55, y: -4.1 },
  { id: 'down', text: '下', r: 0, x: 3.6, y: -4.1 },
  { id: 'right', text: '右', r: 90, x: 4.65, y: -4.1 },
]
const TOOLS: [ToolName, string, string][] = [['hint', '提示', '劃掉 2 張錯的'], ['time', '+30 秒', '加時'], ['swap', '換玩具', '說書人可換 1 個']]

export const remaining = ({ cards }: PlayingState) => cards.filter((c) => c.state === 'in').length

// 給報讀軟體聽的說明。畫面上只留答案和結果，見 Game 裡的 Sign
export function headline({ phase, role, cards, answer, history, swapping }: PlayingState) {
  const text = answer === null ? '' : cards[answer].text // 猜的人在公布前沒有 answer
  if (phase === 'reveal') return history.at(-1)?.ok ? '猜對了！' : '可惜，沒猜中'
  if (role === 'teller') return swapping ? '換掉一個玩具' : text
  if (phase === 'pick') return '說書人正在翻玩具箱'
  return swapping ? '等他換玩具，可以繼續猜' : '他在演哪一張？'
}

export default function Game({ state, send, moveToy, leave }: { state: PlayingState; send: Send; moveToy: MoveToy; leave: () => void }) {
  const [mode, setMode] = useState<Mode>('move')
  const [active, setActive] = useState(0) // 最後碰過的玩具，面對的方向和躺下都作用在它身上
  const teller = state.role === 'teller'
  const { phase } = state
  const acting = phase === 'act'
  const swapping = teller && acting && state.swapping
  const remain = remaining(state)
  const won = phase === 'reveal' && Boolean(state.history.at(-1)?.ok)
  const toy = state.toys[active]

  useEffect(() => {
    if (state.wrong && phase === 'act') play('wrong')
  }, [state.wrong, phase])
  useEffect(() => {
    if (phase === 'reveal') play(won ? 'right' : 'wrong')
  }, [phase, won])

  const quiet = !teller && phase !== 'reveal' // 猜的人看桌上就知道在做什麼，木牌只寫第幾題
  const title = `第 ${state.q} 題`
  return (
    <>
      <Corner leave={leave} confirm />
      <Sign text={quiet ? title : swapping ? '換玩具' : headline(state)} note={quiet ? undefined : title} position={place(-3.1, 3.05)} w={7.4} h={1.25} />
      <Clock endsAt={state.endsAt} position={place(1.9, 3)} />
      <Block size={[10.9, 0.3, 6.9]} position={[TABLE[0], 0.15, TABLE[2]]} color={COLORS.table} />

      {phase === 'pick' && teller && <PickToys state={state} send={send} />}
      {phase === 'pick' && !teller && <ShakingBox position={TABLE} />}
      {swapping && <SwapToys state={state} send={send} />}
      {phase !== 'pick' && !swapping && <Stage state={state} mode={mode} active={active} setActive={setActive} moveToy={moveToy} send={send} />}
      {won && <Confetti />}

      <Cards state={state} remain={remain} send={send} />

      {teller && acting && !swapping && (
        <>
          {MODES.map(([name, label], i) => (
            <Button key={name} id={`mode-${name}`} text={label} x={-7.2 + i * 1.26} y={-3.75} w={1.1} size={0.27} pressed={mode === name} onPress={() => setMode(name)} />
          ))}
          <Button id="clear" text="全擦" x={0.36} y={-3.75} w={1.1} size={0.27} onPress={() => send({ type: 'erase', id: 'all' })} />
          {FACES.map(({ id, text, r, x, y }) => (
            <Button key={id} id={`face-${id}`} text={text} label={`面對${text}`} x={x} y={y} w={0.95} h={0.5} size={0.3} pressed={(toy.r + 360) % 360 === r} onPress={() => moveToy(active, { r })} />
          ))}
          <Button id="lie" text="躺下" x={6.4} y={-3.75} w={1.5} size={0.34} pressed={toy.f} onPress={() => moveToy(active, { f: !toy.f })} />
        </>
      )}
      {!teller &&
        TOOLS.map(([name, label, desc], i) => (
          <Button
            key={name}
            id={`tool-${name}`}
            text={label}
            label={`${label}，${state.tools[name] ? desc : '用過了'}`}
            x={-6 + i * 2.7}
            y={-3.75}
            w={2.4}
            h={0.95}
            size={0.34}
            color={COLORS.yellow}
            disabled={!acting || !state.tools[name] || (name === 'hint' && remain < 5)}
            onPress={() => send({ type: 'tool', name })}
          />
        ))}
    </>
  )
}
