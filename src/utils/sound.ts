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

// 瀏覽器規定使用者碰過頁面才能出聲
export const canPlay = () => !muted && !!navigator.userActivation?.hasBeenActive

export function play(name: keyof typeof SOUNDS) {
  if (!canPlay()) return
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

// 木頭敲擊聲＝幾個很快消失的泛音疊在一起，越高的消失越快。[頻率, 音量, 長度]
const WOOD = [[430, 1, 0.13], [1120, 0.6, 0.07], [2350, 0.35, 0.035]]
let limiter: DynamicsCompressorNode | undefined

// strength 0～1：撞得越重越大聲、越清脆。pitch：1 是原本的音高，越大越尖
export function knock(strength: number, pitch: number) {
  if (!canPlay()) return
  audio ??= new AudioContext()
  if (!limiter) {
    limiter = new DynamicsCompressorNode(audio, { threshold: -10, ratio: 12, attack: 0.001, release: 0.08 }) // 好幾個同時落地才不會爆音
    limiter.connect(audio.destination)
  }
  const start = audio.currentTime
  WOOD.forEach(([frequency, loudness, length], i) => {
    const tone = new OscillatorNode(audio!, { frequency: frequency * pitch })
    const volume = new GainNode(audio!, { gain: 0 })
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(0.28 * loudness * strength ** (1 + i * 0.4), start + 0.002)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + length)
    tone.connect(volume).connect(limiter!)
    tone.start(start)
    tone.stop(start + length)
  })
}
