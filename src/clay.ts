import {
  AmbientLight,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  CylinderGeometry,
  WebGLRenderer,
  type Material,
  type BufferGeometry,
} from 'three'
import { names } from './model'

type Finish = readonly [
  skin: string,
  hair: string,
  cloth: string,
  trim: string,
  legs: string,
  height: number,
]
const colors: readonly Finish[] = [
  ['#e3a976', '#573523', '#b76d53', '#ffdfad', '#704137', 0.98],
  ['#c5895d', '#603a26', '#748693', '#d7be90', '#544234', 1.06],
  ['#995b3a', '#34251e', '#f9f4e6', '#73909a', '#827365', 1],
  ['#bc7d51', '#3d261f', '#be916b', '#704e34', '#414849', 1.07],
  ['#be865d', '#281f1e', '#84936e', '#efc279', '#55483f', 0.96],
  ['#deab85', '#998572', '#967457', '#ede0cb', '#4c3f38', 1.04],
  ['#c58e64', '#aaa39a', '#777c90', '#e4c397', '#494951', 0.97],
  ['#875235', '#2d211f', '#486270', '#b98855', '#514037', 1.03],
  ['#f5bd8f', '#a25e39', '#efe4ce', '#9e7253', '#614944', 0.95],
  ['#855030', '#302220', '#6e796a', '#e5cdad', '#41403c', 1.09],
  ['#ecc192', '#49302c', '#a06657', '#82756a', '#364353', 0.99],
  ['#d9ae8b', '#cbc2b3', '#aa9d79', '#738365', '#665440', 1.01],
]
type XYZ = readonly [number, number, number]
type Part = Readonly<{ form: BufferGeometry; finish: Material; center: XYZ; size: XYZ }>
function shape({ form, finish, center, size }: Part): Mesh {
  const mesh = new Mesh(form, finish)
  mesh.position.set(...center)
  mesh.scale.set(...size)
  return mesh
}
function joint(center: XYZ): Group {
  const group = new Group()
  group.position.set(...center)
  return group
}
function contact(): MeshBasicMaterial {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is required to draw contact shadows')
  const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  shade.addColorStop(0, 'rgba(43,25,13,.64)')
  shade.addColorStop(0.42, 'rgba(55,34,23,.32)')
  shade.addColorStop(1, 'rgba(44,27,14,0)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 128, 128)
  return new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false })
}
function sculptor() {
  const sphere = new SphereGeometry(1, 18, 14)
  const tapered = new CylinderGeometry(0.73, 1, 1, 24)
  const shadow = new PlaneGeometry(1, 1)
  const base = contact()
  const finishes = new Map<string, MeshStandardMaterial>()
  function paint(color: string): Material {
    const saved = finishes.get(color)
    if (saved) return saved
    const finish = new MeshStandardMaterial({ color, roughness: 0.9 })
    finishes.set(color, finish)
    return finish
  }
  const oval = (color: string, center: XYZ, size: XYZ): Mesh =>
    shape({ form: sphere, finish: paint(color), center, size })
  const flare = (color: string, center: XYZ, size: XYZ): Mesh =>
    shape({ form: tapered, finish: paint(color), center, size })
  function sculpt(id: number) {
    const [skin, hair, coat, trim, pants, scale] = colors[id]
    const shoes = '#463127'
    const root = joint([0, 0, 0])
    root.scale.setScalar(scale)
    const body = joint([0, 31, 0])
    const skull = joint([0, 37, 0])
    const shade = shape({ form: shadow, finish: base, center: [-6, 0.12, -3], size: [57, 32, 1] })
    shade.rotation.x = -Math.PI / 2
    root.add(shade, body)
    const dress = [0, 2, 4, 6, 8].includes(id)
    body.add(
      oval(coat, [0, 13, 0], [11, 16, 8]),
      flare(coat, [0, 8, 0], [11, 14, 8]),
      oval(coat, [0, 1, 0], [11, 3.3, 8]),
      oval(skin, [0, 27, 0], [5, 5, 5]),
      skull,
    )
    if (dress)
      body.add(flare(coat, [0, -2, 0], [14, 18, 11]), oval(coat, [0, -11, 0], [14, 2.7, 11]))
    if ([0, 3, 5, 8, 11].includes(id)) {
      body.add(oval(trim, [0, 7, 5], [8, 14, 3.4]))
      for (const side of [-1, 1]) body.add(oval(trim, [side * 5, 21, 4.5], [1.4, 6, 1.3]))
    }
    if (id === 7 || id === 10 || id === 1) {
      const belt = oval(trim, [0, 13, 7.5], [1.5, 15, 1.1])
      belt.rotation.z = -0.66
      body.add(belt, oval('#815436', [-11, 4, 1], [5, 8.3, 8]))
    }
    if (id === 2) {
      body.add(oval(trim, [0, 21, 6], [5, 4, 1.7]))
    }
    if (id === 4 || id === 6 || id === 9 || id === 10)
      body.add(oval(trim, [0, 25, 0], [8, 2.8, 7.4]), oval(trim, [3, 21, 6], [2.7, 6, 2]))
    skull.add(oval(skin, [0, 1, 0], [11.2, 12, 10.4]), oval(skin, [0, -1, 10], [1.45, 1.45, 1.7]))
    const curls = [2, 7, 9].includes(id)
    for (const side of [-1, 1]) {
      skull.add(
        oval('#261d1a', [side * 4.45, 0.35, 9.55], [0.95, 1.65, 0.82]),
        oval(skin, [side * 10.6, -0.2, 0.3], [1.8, 2.7, 2.15]),
        oval(hair, [side * 9.7, 5, 0.15], [2.4, 5.5, 5.65]),
      )
      if (id === 5 || id === 6) {
        skull.add(
          oval('#503d2f', [side * 4.6, 0.4, 10.1], [4.18, 3.9, 0.52]),
          oval('#b39377', [side * 4.6, 0.4, 10.7], [3.46, 3.15, 0.35]),
          oval('#33251d', [side * 4.6, 0.2, 11], [0.9, 1.35, 0.35]),
        )
      }
    }
    skull.add(oval(hair, [0, 8, -1.8], [12, 7.45, 11.8]), oval(hair, [0, 3, -5.7], [11.4, 11, 7.8]))
    const fringe = oval(hair, [-3.9, 8, 6.25], [8.1, 4.25, 5])
    fringe.rotation.z = 0.4
    skull.add(fringe)
    if (curls)
      for (let j = 0; j < 10; j++) {
        const angle = (j * Math.PI) / 5
        skull.add(
          oval(
            hair,
            [Math.sin(angle) * 8.1, 8 + Math.cos(angle), Math.cos(angle) * 8.1 - 1],
            [5.1, 5.3, 4.8],
          ),
        )
      }
    if ([0, 2, 6, 8].includes(id)) skull.add(oval(hair, [0, 9, -12], [7.5, 7.8, 7.5]))
    if ([4, 10].includes(id)) skull.add(oval(hair, [0, -4, -7.2], [12.7, 11, 7.3]))
    if ([3, 5, 9, 11].includes(id)) skull.add(oval(hair, [0, -5.45, 9.2], [4.5, 1.4, 1.3]))
    if ([1, 7, 10, 11].includes(id)) {
      const hat = id === 1 || id === 11 ? '#c3a069' : id === 10 ? '#844639' : coat
      skull.add(
        oval(hat, [0, 12, -1], [13.3, 6.8, 13.3]),
        oval(hat, [0, 9, 2], [id === 1 || id === 11 ? 18 : 13.8, 1.6, 16]),
      )
    }
    const limbs = [-1, 1].map((side) => {
      const thigh = joint([side * 5, 0, 0]),
        knee = joint([0, -15, 0]),
        ankle = joint([0, -15, 0])
      const arm = joint([side * 10, 20, 0]),
        elbow = joint([0, -11, 0])
      const trouser = dress ? skin : pants
      thigh.add(oval(pants, [0, -7, 0], [4.85, 11, 5.2]), knee)
      knee.add(oval(trouser, [0, -6.9, 0], [3.9, 10.4, 4.1]), ankle)
      ankle.add(oval(shoes, [0, -0.25, 2.5], [4.25, 3.25, 7.4]))
      arm.rotation.z = side * 0.12
      arm.add(oval(coat, [0, -5.4, 0], [4, 8, 4.3]), elbow)
      elbow.add(oval(coat, [0, -4, 0], [3.55, 7.3, 3.8]), oval(skin, [0, -11, 0], [3.1, 4, 3]))
      body.add(arm, thigh)
      return { thigh, knee, ankle, arm, elbow, side }
    })
    return { root, body, skull, limbs, scale }
  }
  function dispose(): void {
    for (const geometry of [sphere, tapered, shadow]) geometry.dispose()
    for (const material of finishes.values()) material.dispose()
    base.map?.dispose()
    base.dispose()
  }
  return { sculpt, dispose }
}
export type Pose = Readonly<{ x: number; y: number; yaw: number; distance: number; motion: number }>
const sinPitch = 0.49
const cosPitch = Math.sqrt(1 - sinPitch ** 2)
export function clayStudio(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setSize(1536 * 1.5, 1024 * 1.5, false)
  const scene = new Scene()
  const camera = new OrthographicCamera(-768, 768, 512, -512, 1, 5000)
  camera.position.set(0, 2300 * sinPitch, 2300 * cosPitch)
  camera.lookAt(0, 0, 0)
  const key = new DirectionalLight(0xffecd2, 2.05)
  key.position.set(4, 8, 5)
  const rim = new DirectionalLight(0xffedd5, 1.7)
  rim.position.set(-3, 5, -4)
  scene.add(
    new HemisphereLight(0xfff6ee, 0xb6917a, 1.15),
    new AmbientLight(new Color('#ede8e2'), 0.36),
    key,
    rim,
  )
  const atelier = sculptor()
  const actors = names.map((_, i) => atelier.sculpt(i))
  for (const actor of actors) scene.add(actor.root)
  function draw(poses: readonly Pose[]): void {
    for (const [i, p] of poses.entries()) {
      const { root, body, skull, limbs, scale } = actors[i]
      root.position.set(p.x - 768, 0, (p.y - 512) / sinPitch)
      root.rotation.y = p.yaw
      // Each planted foot travels back at walking speed, then swings forward with a bent knee.
      const phase = (p.distance / (44 * scale)) % 1
      body.position.y = 31.5 + p.motion * (0.25 - 1.25 * Math.cos(4 * Math.PI * phase))
      body.rotation.z = 0.035 * p.motion * Math.sin(2 * Math.PI * phase)
      skull.rotation.y = 0.09 * Math.sin(i * 11) + 0.045 * p.motion * Math.sin(2 * Math.PI * phase)
      for (const { thigh, knee, ankle, arm, elbow, side } of limbs) {
        const t = (phase + (side === 1 ? 0.5 : 0)) % 1
        const swing = (t - 0.5) * 2
        const z = (t < 0.5 ? 11 - 44 * t : -11 * Math.cos(Math.PI * swing)) * p.motion
        const y = body.position.y - 3.5 - (t > 0.5 ? 6.8 * Math.sin(Math.PI * swing) * p.motion : 0)
        const bend = Math.acos(Math.min(1, Math.hypot(y, z) / 30))
        thigh.rotation.x = -Math.atan2(z, y) - bend
        knee.rotation.x = 2 * bend
        ankle.rotation.x = -thigh.rotation.x - knee.rotation.x
        arm.rotation.x = 0.43 * Math.cos(2 * Math.PI * t) * p.motion - 0.05
        elbow.rotation.x = -0.23 - 0.18 * p.motion
      }
    }
    renderer.render(scene, camera)
  }
  function portraits(): string[] {
    const portrait = new OrthographicCamera(-19, 19, 19, -19, 1, 200)
    portrait.position.set(0, 79, 100)
    portrait.lookAt(0, 64, 0)
    renderer.setSize(220, 220, false)
    for (const { root } of actors) root.visible = false
    const faces = actors.map(({ root }) => {
      root.visible = true
      root.position.y = 64 * (1 - root.scale.x)
      root.rotation.y = 0.27
      renderer.render(scene, portrait)
      root.visible = false
      return canvas.toDataURL()
    })
    for (const { root } of actors) root.visible = true
    renderer.setSize(2304, 1536, false)
    return faces
  }
  function dispose(): void {
    atelier.dispose()
    renderer.dispose()
  }
  return { draw, portraits, dispose }
}
