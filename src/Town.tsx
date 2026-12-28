import {
  useId,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import { Minus, Plus } from 'lucide-react'
import { names, type Story, type Category } from './model'
import map from './willowbrook.png'

const clothes = [
  '#a85f45',
  '#76889a',
  '#e7dfd3',
  '#85725c',
  '#65765f',
  '#b69162',
  '#9f795e',
  '#516877',
  '#bca68c',
  '#768268',
  '#8a6151',
  '#b8b1a1',
]
const hair = [
  '#4c3329',
  '#643b23',
  '#302423',
  '#392a20',
  '#322321',
  '#c3b09a',
  '#aa9685',
  '#332422',
  '#824729',
  '#2f211e',
  '#433027',
  '#a19c8b',
]
const skin = ['#edbf91', '#e4af80', '#a66d49', '#ba8058', '#ca9265', '#eeb985']
function Figure({ id, face }: { id: number; face: 'left' | 'right' }): ReactElement {
  const torso = useId()
  const dress = id % 2 === 0
  const tone = skin[id % 6]
  const coat = clothes[id]
  return (
    <svg
      aria-hidden="true"
      className="figure"
      viewBox="0 0 44 82"
      style={{ transform: face === 'left' ? 'scaleX(-1)' : 'none' }}
    >
      <g fill={tone}>
        {[1, 0].map((n) => (
          <g className={'leg limb l' + n} key={n}>
            <path d="M17 47l8 1 1 27-7 1z" fill={dress ? tone : '#47413b'} />
            <path d="M18 74l8-1 6 4q2 4-14 3z" fill="#382a20" />
            <path d="M17 47l8 1 1 27-7 1z" fill="url(#shade)" />
          </g>
        ))}
        <path d="M23 25Q33 24 37 47L32 49 22 35" fill={coat} />
        <circle cx="35" cy="48" r="3" />
        <path d="M17 16h10v14H17z" />
        <path
          id={torso}
          d={
            dress
              ? 'M16 23Q22 27 26 23Q34 26 29 42L36 62Q23 69 6 62L13 41Q7 30 16 23'
              : 'M15 23Q20 26 26 23Q34 24 32 50Q25 54 10 51L10 32Q10 25 15 23'
          }
          fill={coat}
        />
        <use href={'#' + torso} fill="url(#shade)" />
        <g className="arm limb">
          <ellipse cx="12" cy="49" rx="3" ry="4" />
          <path d="M9 47Q5 24 14 26Q20 27 15 47Z" fill={coat} />
          <path d="M9 47Q5 24 14 26Q20 27 15 47Z" fill="url(#shade)" />
        </g>
        <circle cx="22" cy="13" r="10" />
        <ellipse cx="23" cy="13" rx="10" ry="11" fill="url(#shade)" />
        <circle cx="29" cy="14" r="1.1" fill="#2d221d" />
        <circle cx="32" cy="16" r="1.5" />
        <path d="M32 11Q27 12 23 8L18 16L17 22Q9 21 10 11C10 -2 32 -4 32 11" fill={hair[id]} />
        {dress && <circle cx="11" cy="13" r="6" fill={hair[id]} />}
        <circle cx="18" cy="15" r="2.5" />
        <ellipse cx="21" cy="11" rx="11" ry="10" fill="url(#glint)" />
      </g>
    </svg>
  )
}
export function Avatar({ id }: { id: number }): ReactElement {
  return (
    <span className="avatar">
      <Figure id={id} face="right" />
    </span>
  )
}
type Point = readonly [number, number]
const nodes: readonly Point[] = [
  [190, 600],
  [472, 576],
  [558, 533],
  [613, 599],
  [660, 651],
  [722, 698],
  [830, 721],
  [958, 683],
  [1025, 609],
  [995, 560],
  [856, 489],
  [815, 440],
  [1070, 504],
  [1151, 531],
  [1234, 560],
  [891, 808],
  [695, 803],
  [645, 485],
  [916, 421],
  [732, 545],
  [487, 608],
]
const edges: number[][] = [
  [0, 20],
  [20, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [8, 9],
  [9, 10],
  [10, 11],
  [10, 19],
  [19, 3],
  [2, 17],
  [17, 11],
  [11, 18],
  [9, 12],
  [12, 13],
  [13, 14],
  [6, 15],
  [5, 16],
]
const slots: number[] = [1, 2, 13, 12, 11, 18, 4, 3, 7, 15, 16, 14]
const sites: Record<Category, number> = { Market: 0, Healthcare: 2, Community: 4, 'Mutual aid': 6 }
function route(start: number, end: number): number[] {
  const queue: number[][] = [[start]]
  const visited: Set<number> = new Set()
  for (const path of queue) {
    const at: number = path[path.length - 1]
    if (at === end) return path
    if (visited.has(at)) continue
    visited.add(at)
    for (const [a, b] of edges) if (a === at || b === at) queue.push([...path, a === at ? b : a])
  }
  throw new RangeError('Disconnected map nodes ' + start + ' and ' + end)
}
function exchange(order: readonly number[], a: number, b: number): number[] {
  return order.map((i) => (i === a ? b : i === b ? a : i))
}
function assign(order: readonly number[], story: Story): number[] {
  const site: number = sites[story.kind]
  const first: number[] = exchange(order, story.subject, order[site])
  return exchange(first, story.other, first[site + 1])
}
const origin: number[] = names.map((_, id) => id)
type Placement = { from: readonly number[]; to: readonly number[]; tick: number }
function place(story: Story | undefined): Placement {
  return { from: origin, to: story ? assign(origin, story) : origin, tick: story?.tick ?? -1 }
}
function position([x, y]: Point): CSSProperties {
  return { left: x / 15.36 + '%', top: y / 10.24 + '%' }
}
function Walker({
  id,
  placement,
  story,
  inspect,
  running,
  duration,
}: {
  id: number
  placement: Placement
  story: Story | undefined
  inspect: (id: number) => void
  running: boolean
  duration: number
}): ReactElement {
  const ref = useRef<HTMLButtonElement>(null)
  const from: number = slots[placement.from.indexOf(id)]
  const to: number = slots[placement.to.indexOf(id)]
  const active: boolean = story?.subject === id
  const timer = useRef<Animation | null>(null)
  useEffect(() => {
    if (
      from === to ||
      !ref.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const path: number[] = route(from, to)
    const anim: Animation = ref.current.animate(
      path.map((i) => position(nodes[i]) as Keyframe),
      { duration: Math.min(2300, (path.length - 1) * 460), easing: 'ease-in-out' },
    )
    timer.current = anim
    return () => {
      anim.cancel()
      timer.current = null
    }
  }, [from, to, placement.tick])
  useEffect(() => {
    if (!timer.current) return
    timer.current.playbackRate = duration
    if (!running) timer.current.finish()
  }, [running, duration, placement.tick])
  const facing =
    to === 13 || to === 18 || to === 4 || to === 14 || to === 7 || to === 2 ? 'left' : 'right'
  return (
    <button
      ref={ref}
      className={
        'walker ' + (active ? 'speaking ' : '') + (running && from !== to ? 'walking' : '')
      }
      style={{ ...position(nodes[to]), zIndex: active ? 20 : Math.floor(nodes[to][1] / 100) }}
      onClick={() => inspect(id)}
      aria-label={'Inspect ' + names[id]}
    >
      <Figure id={id} face={facing} />
      <span className="tag">{names[id]}</span>
    </button>
  )
}
type MapProps = {
  story: Story | undefined
  inspect: (id: number) => void
  running: boolean
  speed: number
  detail: (item: Story) => void
}
export function Village({ story, inspect, running, speed, detail }: MapProps): ReactElement {
  const [placement, setPlacement] = useState<Placement>(() => {
    const p = place(story)
    return { ...p, from: p.to }
  })
  const [zoom, setZoom] = useState(() =>
    window.matchMedia('(max-width: 560px) and (min-height: 735px)').matches ? 1.5 : 1,
  )
  const [pan, setPan] = useState<Point>([0, 0])
  const drag = useRef<Point | null>(null)
  if (placement.tick !== (story?.tick ?? -1)) {
    setPlacement(
      story
        ? { from: placement.to, to: assign(placement.to, story), tick: story.tick }
        : place(undefined),
    )
  }
  function scale(z: number): void {
    setZoom(z)
    setPan([0, 0])
  }
  function move(e: PointerEvent<HTMLDivElement>): void {
    if (!drag.current) return
    const limit = (val: number, size: number): number =>
      Math.sign(val) * Math.min(Math.abs(val), (size * (zoom - 1)) / 2)
    setPan([
      limit(e.clientX - drag.current[0], e.currentTarget.clientWidth),
      limit(e.clientY - drag.current[1], e.currentTarget.clientHeight),
    ])
  }
  const focus: Point = nodes[slots[story ? sites[story.kind] : 0]]
  return (
    <>
      <svg width="0" height="0" className="defs" aria-hidden="true">
        <defs>
          <linearGradient id="shade">
            <stop stopColor="#251916" stopOpacity=".56" />
            <stop offset=".7" stopColor="#fff7e1" stopOpacity=".12" />
            <stop offset="1" stopColor="#281d18" stopOpacity=".28" />
          </linearGradient>
          <radialGradient id="glint" cx=".68" cy=".15" r=".64">
            <stop stopColor="#fff5df" stopOpacity=".29" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
      <div
        className="village"
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y', cursor: zoom > 1 ? 'grab' : 'default' }}
        onPointerDown={(e) => {
          if (zoom === 1 || (e.target as Element).closest('button')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = [e.clientX - pan[0], e.clientY - pan[1]]
        }}
        onPointerMove={move}
        onLostPointerCapture={() => {
          drag.current = null
        }}
      >
        <div
          className="land"
          style={{ transform: 'translate(' + pan[0] + 'px,' + pan[1] + 'px) scale(' + zoom + ')' }}
        >
          <img className="town" alt="Willowbrook town square" src={map} draggable={false} />
          {names.map((name, id) => (
            <Walker
              key={name + placement.tick}
              id={id}
              placement={placement}
              story={story}
              inspect={inspect}
              running={running}
              duration={speed}
            />
          ))}
          {story && (
            <button
              className="bubble"
              key={story.tick}
              style={{
                ...position([
                  focus[0],
                  focus[1] -
                    (story.kind === 'Mutual aid' ? 145 : story.kind === 'Market' ? 138 : 106),
                ]),
                scale: String(1 / zoom),
              }}
              onClick={() => detail(story)}
              title="Open event details"
            >
              {names[story.subject]} {story.action}
            </button>
          )}
        </div>
      </div>
      <div className="zoom glass">
        <button disabled={zoom >= 2.5} title="Zoom in" onClick={() => scale(zoom + 0.25)}>
          <Plus />
        </button>
        <button title="Reset view" onClick={() => scale(1)}>
          {Math.round(zoom * 100)}%
        </button>
        <button disabled={zoom === 1} title="Zoom out" onClick={() => scale(zoom - 0.25)}>
          <Minus />
        </button>
      </div>
    </>
  )
}
