import { Suspense, useState, type ReactNode } from 'react'
import { COLORS } from '../constants/theme.ts'
import HideLoading from './components/HideLoading.tsx'
import { Sign } from './components/Sign.tsx'
import World from './components/World.tsx'
import { useGame } from './hooks/useGame.ts'
import Game, { headline, remaining } from './pages/Game.tsx'
import Viewer from './components/Viewer.tsx'
import Gallery from './pages/Gallery.tsx'
import Home from './pages/Home.tsx'
import Lobby, { lobbyHint } from './pages/Lobby.tsx'
import Result, { summary } from './pages/Result.tsx'
import { place } from './utils/view.ts'

export default function App() {
  const { state, toast, send, moveToy } = useGame()
  const [code, setCode] = useState('')
  const [gallery, setGallery] = useState(false) // 首頁打開了玩具箱
  const [viewing, setViewing] = useState<number | null>(null) // 放大看的玩具
  const leave = () => send({ type: 'leave' })

  let screen: ReactNode = null // state 是 undefined：還在連線，繼續顯示載入動畫
  let status = '' // 給報讀軟體聽的目前狀況
  if (state === null) {
    screen = gallery ? <Gallery onView={setViewing} onClose={() => setGallery(false)} /> : <Home code={code} send={send} onGallery={() => setGallery(true)} />
  } else if (state?.phase === 'lobby') {
    screen = <Lobby state={state} send={send} leave={leave} />
    status = `房號 ${state.code}。${lobbyHint(state)}`
  } else if (state?.phase === 'result') {
    screen = <Result state={state} send={send} leave={leave} />
    status = summary(state)
  } else if (state) {
    // key 換題時改變，React 會重建整個元件，選到的卡片、畫圖工具等 useState 自動歸零
    screen = <Game key={state.q} state={state} send={send} moveToy={moveToy} leave={leave} />
    status = `第 ${state.q} 題。${headline(state)}。剩 ${remaining(state)} 張`
  }

  return (
    <>
      <h1 className="hidden">玩具劇場</h1>
      <p id="status" className="hidden" role="status">{status}</p>
      <p id="toast" className="hidden" role="alert">{toast}</p>
      {state === null && !gallery && (
        <form onSubmit={(e) => { e.preventDefault(); if (code.length === 4) send({ type: 'join', code }) }}>
          <input id="code" className="hidden" aria-label="朋友給你的房號，4 個數字" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" autoComplete="off" autoFocus />
        </form>
      )}
      <div id="keys" />
      <World>
        <Suspense fallback={null}>
          {screen}
          {screen && <HideLoading />}
        </Suspense>
        {toast && <Sign text={toast} position={place(0, 0.4, 7)} w={toast.length * 0.46 + 0.8} size={0.42} color={COLORS.yellow} />}
      </World>
      {viewing !== null && <Viewer t={viewing} onClose={() => setViewing(null)} />}
      <p id="turn">請把手機轉成橫的</p>
    </>
  )
}
