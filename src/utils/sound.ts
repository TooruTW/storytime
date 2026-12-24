// 音效直接用瀏覽器合成，不需要音檔。每個音：[頻率, 幾秒後開始, 長度]
const SOUNDS = {
  press: [[320, 0, 0.06]],
  pick: [[520, 0, 0.07], [700, 0.05, 0.07]],
  drop: [[170, 0, 0.09]],
  tick: [[880, 0, 0.04]],
  wrong: [[220, 0, 0.16], [160, 0.14, 0.26]],
  right: [[523, 0, 0.14], [659, 0.11, 0.14], [784, 0.22, 0.14], [1047, 0.33, 0.35]],
} satisfies Record<string, [number, number, number][]>

let audio: AudioContext | undefined
let muted = localStorage.getItem('muted') === '1'
export const isMuted = () => muted
export function setMuted(value: boolean) {
  muted = value
  localStorage.setItem('muted', value ? '1' : '0')
}

export function play(name: keyof typeof SOUNDS) {
  // 瀏覽器規定使用者碰過頁面才能出聲，還沒碰就安靜略過
  if (muted || !navigator.userActivation?.hasBeenActive) return
  audio ??= new AudioContext()
  for (const [frequency, delay, length] of SOUNDS[name]) {
    const start = audio.currentTime + delay
    const tone = new OscillatorNode(audio, { type: 'triangle', frequency })
    const volume = new GainNode(audio, { gain: 0.16 })
    volume.gain.setValueAtTime(0.16, start)
    volume.gain.exponentialRampToValueAtTime(0.001, start + length)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + length)
  }
}
