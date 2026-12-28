import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import { Minus, Plus } from 'lucide-react'
import { names, type Story, type Category } from './model'
import { clayStudio, type Pose } from './clay'
import map from './willowbrook.png'

export const Portraits = createContext<readonly string[]>([])
export function Avatar({ id }: { id: number }): ReactElement {
  const faces = useContext(Portraits)
  return (
    <span className="avatar">
      <img alt="" src={faces[id]} />
    </span>
  )
}
type Point = readonly [number, number]
const nodes: readonly Point[] = [
  [539, 574],
  [472, 576],
  [558, 533],
  [613, 599],
  [660, 651],
  [722, 698],
  [830, 721],
  [958, 683],
  [1025, 609],
  [995, 560],
  [846, 472],
  [815, 440],
  [1070, 504],
  [1151, 531],
  [1234, 560],
  [891, 808],
  [695, 803],
  [634, 494],
  [916, 421],
  [678, 560],
  [632, 551],
  [691, 671],
  [956, 648],
  [1018, 556],
  [1123, 553],
  [886, 546],
  [802, 524],
  [710, 544],
]
const edges: number[][] = [
  [1, 0],
  [2, 0],
  [0, 20],
  [20, 19],
  [19, 27],
  [27, 26],
  [26, 25],
  [25, 23],
  [23, 24],
  [24, 13],
  [24, 14],
  [23, 12],
  [11, 10],
  [18, 10],
  [10, 26],
  [3, 20],
  [3, 4],
  [4, 21],
  [21, 5],
  [5, 6],
  [6, 22],
  [7, 22],
  [22, 8],
  [8, 9],
  [9, 23],
  [6, 15],
  [5, 16],
  [17, 20],
]
const slots: number[] = [1, 2, 13, 12, 11, 18, 4, 3, 7, 15, 16, 14]
const sites: Record<Category, number> = { Market: 0, Healthcare: 2, Community: 4, 'Mutual aid': 6 }

function distance(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], (a[1] - b[1]) / 0.49)
}
function route(start: number, end: number): number[] {
  const queue = [{ path: [start], length: 0 }]
  const visited = new Set<number>()
  while (queue.length) {
    queue.sort((a, b) => b.length - a.length)
    const { path, length } = queue.pop()!
    const at = path[path.length - 1]
    if (at === end) return path
    if (visited.has(at)) continue
    visited.add(at)
    for (const [a, b] of edges)
      if (a === at || b === at)
        queue.push({
          path: [...path, a === at ? b : a],
          length: length + distance(nodes[a], nodes[b]),
        })
  }
  throw new RangeError('Disconnected map nodes ' + start + ' and ' + end)
}
function exchange(order: readonly number[], a: number, b: number): number[] {
  return order.map((i) => (i === a ? b : i === b ? a : i))
}
function assign(order: readonly number[], story: Story): number[] {
  const site: number = sites[story.kind]
  const first: number[] = exchange(order, story.subject, order[site])
  return story.reply ? exchange(first, story.other, first[site + 1]) : first
}
const origin: number[] = names.map((_, id) => id)
type Placement = { from: readonly number[]; to: readonly number[]; tick: number }
function position([x, y]: Point): CSSProperties {
  return { left: x / 15.36 + '%', top: y / 10.24 + '%' }
}

function angle(a: Point, b: Point): number {
  return Math.atan2(b[0] - a[0], (b[1] - a[1]) / 0.49)
}
function turn(a: number, b: number, t: number): number {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
}
function journey(id: number, placement: Placement, story: Story | undefined): (ms: number) => Pose {
  const dest = placement.to.indexOf(id)
  const end = slots[dest]
  const points = route(slots[placement.from.indexOf(id)], end).map((i) => nodes[i])
  const facing =
    story?.reply && (story.subject === id || story.other === id)
      ? angle(nodes[end], nodes[slots[dest ^ 1]])
      : [1, -1, -0.9, 0.52, 0.43, -0.68, -0.7, 0.61, -0.92, -0.7, 0.64, -1][dest]
  const lengths = points.slice(1).map((b, i) => distance(points[i], b))
  const total = lengths.reduce((n, v) => n + v, 0)
  const duration = Math.min(6100, 330 + total * 9.5)
  return (ms: number): Pose => {
    if (total === 0 || ms >= duration)
      return { x: nodes[end][0], y: nodes[end][1], yaw: facing, distance: total, motion: 0 }
    const f = ms / duration
    const progress = f < 0.1 ? (f * f) / 0.18 : f > 0.9 ? 1 - (1 - f) ** 2 / 0.18 : (f - 0.05) / 0.9
    const traveled = total * progress
    let local = traveled
    let k = 0
    while (k < lengths.length - 1 && local > lengths[k]) local -= lengths[k++]
    const a = points[k],
      b = points[k + 1],
      t = local / lengths[k]
    const heading = angle(a, b)
    const yaw = k > 0 ? turn(angle(points[k - 1], a), heading, Math.min(1, local / 30)) : heading
    const motion = Math.min(1, ms / 145, (duration - ms) / 180)
    const lane = 17 * Math.min(1, traveled / 40, (total - traveled) / 40)
    return {
      x: a[0] + t * (b[0] - a[0]) + lane * Math.cos(yaw),
      y: a[1] + t * (b[1] - a[1]) - lane * 0.49 * Math.sin(yaw),
      yaw: turn(yaw, facing, Math.max(0, 1 - (duration - ms) / 300)),
      distance: traveled,
      motion,
    }
  }
}
type MapProps = {
  story: Story | undefined
  inspect: (id: number) => void
  running: boolean
  speed: number
  detail: (item: Story) => void
  setFaces: (faces: readonly string[]) => void
}
function Walkers({
  placement,
  story,
  running,
  speed,
  inspect,
  setFaces,
}: Omit<MapProps, 'detail'> & { placement: Placement }): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)
  const studio = useRef<ReturnType<typeof clayStudio> | null>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [error, report] = useState(false)
  const elapsed = useRef(0)
  const rate = useRef(0)
  const previousTick = useRef(placement.tick)
  useLayoutEffect(() => {
    const surface = canvas.current!
    if (!surface.getContext('webgl2', { alpha: true, antialias: true })) {
      report(true)
      return
    }
    const graphics = clayStudio(surface)
    studio.current = graphics
    setFaces(graphics.portraits())
    return () => {
      graphics.dispose()
      studio.current = null
    }
  }, [setFaces])
  useLayoutEffect(() => {
    rate.current = running ? speed : 0
  }, [running, speed])
  useLayoutEffect(() => {
    if (!studio.current) return
    const journeys = names.map((_, i) => journey(i, placement, story))
    elapsed.current =
      rate.current &&
      previousTick.current + 1 === placement.tick &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0
        : 6200
    previousTick.current = placement.tick
    let last = performance.now()
    let frame = 0
    let previous = -1
    function render(now: number): void {
      elapsed.current += Math.max(0, now - last) * rate.current
      last = now
      if (previous !== elapsed.current) {
        const poses = journeys.map((j) => j(elapsed.current))
        studio.current!.draw(poses)
        poses.forEach(({ x, y }, i) =>
          Object.assign(buttons.current[i]!.style, position([x, y]), {
            zIndex: String(Math.floor(y / 50)),
          }),
        )
        previous = elapsed.current
      }
      if (elapsed.current < 6100) frame = requestAnimationFrame(render)
    }
    render(last)
    return () => cancelAnimationFrame(frame)
  }, [placement, story])
  if (error)
    return (
      <p className="gpuError" role="alert">
        The animated village requires WebGL 2. Enable graphics acceleration and reload. Experiments
        and validation are still available.
      </p>
    )
  return (
    <>
      <canvas aria-hidden="true" ref={canvas} className="clay" />
      {names.map((name, i) => (
        <button
          key={name}
          ref={(el) => {
            buttons.current[i] = el
          }}
          className="walker"
          onClick={() => inspect(i)}
          aria-label={'Inspect ' + name}
        >
          <span className="tag">{name}</span>
        </button>
      ))}
    </>
  )
}
export function Village({
  stories,
  inspect,
  running,
  speed,
  detail,
  setFaces,
}: Omit<MapProps, 'story'> & { stories: readonly Story[] }): ReactElement {
  const story = stories[0]
  const placement = useMemo<Placement>(() => {
    const from = stories.slice(1).reduceRight<readonly number[]>(assign, origin)
    const to = story ? assign(from, story) : origin
    return { from, to, tick: story?.tick ?? -1 }
  }, [stories, story])
  const [zoom, setZoom] = useState(() =>
    window.matchMedia('(max-width: 560px) and (min-height: 735px)').matches ? 1.5 : 1,
  )
  const [pan, setPan] = useState<Point>([0, 0])
  const drag = useRef<Point | null>(null)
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
          <Walkers {...{ placement, story, running, speed, inspect, setFaces }} />
          {story && (
            <button
              className="bubble"
              key={story.tick}
              style={{
                ...position([
                  focus[0],
                  focus[1] -
                    (story.kind === 'Mutual aid' ? 176 : story.kind === 'Market' ? 138 : 106),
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
