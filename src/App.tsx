import { useGame } from './hooks/useGame.ts'
import Home from './pages/Home.tsx'
import Lobby from './pages/Lobby.tsx'
import Game from './pages/Game.tsx'
import Result from './pages/Result.tsx'

export default function App() {
  const { state, toast, send, moveToy } = useGame()

  function leave() {
    if (state?.phase === 'lobby' || confirm('離開後這一輪會結束，確定嗎？')) send({ type: 'leave' })
  }

  let screen = null // undefined：還在連線
  if (state === null) screen = <Home send={send} />
  else if (state?.phase === 'lobby') screen = <Lobby state={state} send={send} leave={leave} />
  else if (state?.phase === 'result') screen = <Result state={state} send={send} leave={leave} />
  // key 一變 React 就重建整個元件，選到的卡片、畫圖工具等 useState 會自動歸零
  else if (state) screen = <Game key={`${state.q}-${state.phase}`} state={state} send={send} moveToy={moveToy} leave={leave} />

  return (
    <>
      <p id="toast" role="status" aria-live="polite">{toast}</p>
      {screen}
    </>
  )
}
