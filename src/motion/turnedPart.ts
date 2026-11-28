/**
 * The three.js side: one steel chess piece, turned on a lathe, drawn by a WebGPU
 * renderer on a transparent canvas that sits between each panel's ground and
 * its words. Its shape and place come from `rig`, which the scroll timeline
 * drives. Nothing here knows about GSAP or Effect UI.
 */
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import {
  cos,
  float,
  hash,
  instanceIndex,
  mix,
  PI,
  sin,
  smoothstep,
  texture,
  uint,
  uniform,
  uv,
  vec2,
  vec3,
  vec4
} from "three/tsl"
import * as THREE from "three/webgpu"
import { crossing } from "./crossing.ts"
import { rig } from "./rig.ts"

export type Backend = "WebGPU" | "WebGL 2"

export interface TurnedPart {
  readonly backend: Backend
  readonly dispose: () => void
}

const AROUND = 96
const ALONG = 180
const LENGTH = 2.4

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Reads a value off a list of [height, value] points, in straight lines. */
type Points = ReadonlyArray<readonly [number, number]>
const along = (points: Points, t: number) => {
  for (let i = 1; i < points.length; i++) {
    const [t1, v1] = points[i]!
    if (t <= t1) {
      const [t0, v0] = points[i - 1]!
      return t1 === t0 ? v1 : v0 + (v1 - v0) * ((t - t0) / (t1 - t0))
    }
  }
  return points[points.length - 1]![1]
}

/**
 * A chess piece. Most of each one is turned: a radius for every height. What a
 * lathe cannot cut is added on top: `deep` and `wide` make the section an oval,
 * `lean` moves it forward, and `cut` changes the radius around the piece.
 */
interface Piece {
  /** Its height beside the king's. */
  readonly height: number
  /** Half its depth, front to back, at each height from foot (0) to top (1). */
  readonly deep: Points
  /** Half its width. Left out, the piece is round. */
  readonly wide?: Points
  /** How far forward the section sits. */
  readonly lean?: Points
  /** How much the section tips: below 0, its front edge drops. */
  readonly tilt?: Points
  readonly cut?: (t: number, angle: number) => number
}

// The foot every Staunton piece stands on.
const foot = (size: number): Points => [
  [0, 0.5 * size], [0.045, 0.5 * size], [0.06, 0.43 * size], [0.085, 0.45 * size],
  [0.11, 0.36 * size]
]

/** One per panel, from the most important piece down. */
const pieces: ReadonlyArray<Piece> = [
  // King: a long stem, a collar, a flared crown, and a cross.
  {
    height: 1,
    deep: [
      ...foot(1.04), [0.2, 0.25], [0.42, 0.17], [0.58, 0.15], [0.6, 0.29], [0.625, 0.29],
      [0.64, 0.2], [0.66, 0.23], [0.8, 0.33], [0.83, 0.33], [0.845, 0.2], [0.87, 0.1],
      [0.885, 0.05], [0.925, 0.05], [0.93, 0.15], [0.96, 0.15], [0.965, 0.05], [1, 0.05]
    ],
    // The cross is flat.
    wide: [[0, 9], [0.875, 9], [0.89, 0.035], [1, 0.035]]
  },
  // Queen: slimmer, with a coronet of points and a ball on top.
  {
    height: 0.94,
    deep: [
      ...foot(1), [0.2, 0.24], [0.42, 0.16], [0.6, 0.14], [0.62, 0.27], [0.645, 0.27],
      [0.66, 0.18], [0.7, 0.2], [0.86, 0.34], [0.885, 0.33], [0.895, 0.2], [0.92, 0.16],
      [0.935, 0.07], [0.955, 0.085], [0.985, 0.06], [1, 0.02]
    ],
    cut: (t, angle) =>
      1 + 0.16 * smooth(0.83, 0.87, t) * smooth(0.9, 0.885, t) * Math.cos(angle * 8)
  },
  // Rook: a tower with battlements.
  {
    height: 0.7,
    deep: [
      ...foot(1.02), [0.22, 0.31], [0.66, 0.26], [0.69, 0.37], [0.76, 0.39], [1, 0.39]
    ],
    cut: (t, angle) =>
      1 - 0.3 * smooth(0.86, 0.88, t) * smooth(0.25, 0.45, Math.cos(angle * 6))
  },
  // Bishop: a mitre with a cut across it.
  {
    height: 0.86,
    deep: [
      ...foot(0.96), [0.2, 0.22], [0.42, 0.14], [0.58, 0.13], [0.6, 0.26], [0.625, 0.26],
      [0.64, 0.15], [0.7, 0.2], [0.78, 0.22], [0.86, 0.16], [0.93, 0.05], [0.945, 0.07],
      [0.975, 0.06], [1, 0.02]
    ],
    cut: (t, angle) =>
      1 - 0.3 * smooth(0.02, 0.008, Math.abs(t - 0.83 - 0.06 * Math.cos(angle))) *
        smooth(-0.2, 0.5, Math.cos(angle))
  },
  // Knight: the one piece a lathe cannot make. Seen from the side it is a
  // chest, a neck that arches back to the crest, and a head that reaches
  // forward and down to the nose, with ears on top. `deep` and `lean` are that
  // outline: half the distance from back to front, and the middle of it.
  // `tilt` tips the slices of the head forward, so the face slopes down to
  // the muzzle the way a horse's does.
  {
    height: 0.88,
    deep: [...foot(1).slice(0, 4), [0.11, 0.36], [0.2, 0.3], [0.3, 0.31], [0.36, 0.28], [0.45, 0.295], [0.54, 0.29], [0.62, 0.285], [0.68, 0.3], [0.74, 0.405], [0.8, 0.47], [0.85, 0.44], [0.885, 0.33], [0.91, 0.185], [0.935, 0.12], [0.97, 0.09], [1, 0.06]],
    wide: [
      ...foot(1), [0.2, 0.3], [0.3, 0.29], [0.4, 0.21], [0.55, 0.17], [0.68, 0.16],
      [0.76, 0.15], [0.84, 0.12], [0.9, 0.14], [0.94, 0.17], [0.98, 0.14], [1, 0.1]
    ],
    lean: [[0, 0], [0.11, 0.0], [0.2, 0.0], [0.3, 0.0], [0.36, 0.02], [0.45, 0.045], [0.54, 0.01], [0.62, -0.045], [0.68, -0.06], [0.74, 0.055], [0.8, 0.17], [0.85, 0.22], [0.885, 0.17], [0.91, 0.035], [0.935, -0.04], [0.97, -0.07], [1, -0.09]],
    tilt: [[0, 0], [0.62, 0], [0.72, -0.5], [0.89, -0.5], [0.93, 0], [1, 0.15]],
    cut: (t, angle) =>
      // A mane: a ridge down the back of the neck.
      (1 + 0.2 * smooth(0.4, 0.55, t) * smooth(0.9, 0.82, t) * smooth(0.8, 1, -Math.cos(angle))) *
      // Two ears: above the head, the middle is pinched away, front and back.
      (1 - smooth(0.905, 0.935, t) * (0.85 - 0.85 * Math.pow(Math.abs(Math.sin(angle)), 3)))
  },
  // Pawn: a short stem, a collar, and a ball.
  {
    height: 0.6,
    deep: [
      ...foot(0.92), [0.22, 0.24], [0.5, 0.15], [0.6, 0.14], [0.62, 0.27], [0.655, 0.27],
      [0.67, 0.13],
      // The ball, as points on a circle.
      ...Array.from({ length: 13 }, (_, i): readonly [number, number] => {
        const turn = (i / 12) * Math.PI
        return [0.835 - 0.165 * Math.cos(turn), Math.max(0.02, 0.235 * Math.sin(turn))]
      })
    ]
  }
]

/** Every vertex of every piece, worked out once. Blending two is then a mix. */
const shaped = pieces.map((piece) => {
  const depth = new Float32Array(ALONG + 1)
  const width = new Float32Array(ALONG + 1)
  const lean = new Float32Array(ALONG + 1)
  const tilt = new Float32Array(ALONG + 1)
  for (let i = 0; i <= ALONG; i++) {
    const t = i / ALONG
    // Close both ends, so the piece is a solid.
    const closed = smooth(0, 0.01, t) * smooth(1, 0.99, t)
    depth[i] = along(piece.deep, t) * closed
    width[i] = Math.min(depth[i]!, piece.wide === undefined ? 9 : along(piece.wide, t) * closed)
    lean[i] = piece.lean === undefined ? 0 : along(piece.lean, t)
    tilt[i] = piece.tilt === undefined ? 0 : along(piece.tilt, t)
  }
  // Take the hard corners off, the way a tool with a radius would.
  const soften = (values: Float32Array) => {
    for (let pass = 0; pass < 2; pass++) {
      const before = values.slice()
      for (let i = 1; i < ALONG; i++) {
        values[i] = (before[i - 1]! + before[i]! * 2 + before[i + 1]!) / 4
      }
    }
  }
  soften(depth)
  soften(width)
  soften(lean)
  soften(tilt)
  const points = new Float32Array((AROUND + 1) * (ALONG + 1) * 3)
  for (let i = 0; i <= ALONG; i++) {
    const t = i / ALONG
    for (let j = 0; j <= AROUND; j++) {
      const angle = (j / AROUND) * Math.PI * 2
      const cut = piece.cut === undefined ? 1 : piece.cut(t, angle)
      const k = (i * (AROUND + 1) + j) * 3
      const forward = Math.cos(angle) * depth[i]! * cut
      points[k] = forward + lean[i]!
      points[k + 1] = (t - 0.5) * LENGTH * piece.height + forward * tilt[i]!
      points[k + 2] = Math.sin(angle) * width[i]! * cut
    }
  }
  return points
})

export const createTurnedPart = async (
  canvas: HTMLCanvasElement
): Promise<TurnedPart> => {
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: true,
    alpha: true
  })
  await renderer.init()
  renderer.setClearColor(0x000000, 0)
  // No tone mapping: a crossing has to match the page's own colours exactly.

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60)
  camera.position.z = 10
  const viewHeight = 2 * camera.position.z * Math.tan((15 * Math.PI) / 180)

  // Steel needs something to reflect.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.42
  room.dispose()

  // One cold light from behind, the colour of layout dye, and a white key.
  const dye = new THREE.DirectionalLight(0x3d5cff, 6)
  dye.position.set(-4, 1.5, -3)
  const key = new THREE.DirectionalLight(0xffffff, 1)
  key.position.set(3, 4, 6)
  scene.add(dye, key)

  // --- the part ---------------------------------------------------------------

  const count = (AROUND + 1) * (ALONG + 1)
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  const uvs = new Float32Array(count * 2)
  const indices: Array<number> = []
  for (let i = 0; i <= ALONG; i++) {
    for (let j = 0; j <= AROUND; j++) {
      const k = i * (AROUND + 1) + j
      uvs[k * 2] = j / AROUND
      uvs[k * 2 + 1] = i / ALONG
      if (i < ALONG && j < AROUND) {
        indices.push(k, k + AROUND + 1, k + 1, k + 1, k + AROUND + 1, k + AROUND + 2)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(indices)

  let turned = -1
  const turn = (profile: number) => {
    const clamped = Math.min(shaped.length - 1, Math.max(0, profile))
    const from = shaped[Math.floor(clamped)]!
    const to = shaped[Math.ceil(clamped)]!
    const mix = clamped - Math.floor(clamped)
    for (let k = 0; k < positions.length; k++) {
      positions[k] = from[k]! + (to[k]! - from[k]!) * mix
    }
    // A normal from the two directions the surface runs in: around and along.
    const ring = AROUND + 1
    for (let i = 0; i <= ALONG; i++) {
      for (let j = 0; j <= AROUND; j++) {
        const k = (i * ring + j) * 3
        // The seam joins column 0 to the last column, so its neighbours wrap.
        const left = (i * ring + (j === 0 ? AROUND - 1 : j - 1)) * 3
        const right = (i * ring + (j === AROUND ? 1 : j + 1)) * 3
        const below = (Math.max(0, i - 1) * ring + j) * 3
        const above = (Math.min(ALONG, i + 1) * ring + j) * 3
        const ax = positions[right]! - positions[left]!
        const ay = positions[right + 1]! - positions[left + 1]!
        const az = positions[right + 2]! - positions[left + 2]!
        const bx = positions[above]! - positions[below]!
        const by = positions[above + 1]! - positions[below + 1]!
        const bz = positions[above + 2]! - positions[below + 2]!
        const nx = by * az - bz * ay
        const ny = bz * ax - bx * az
        const nz = bx * ay - by * ax
        const length = Math.hypot(nx, ny, nz) || 1
        normals[k] = nx / length
        normals[k + 1] = ny / length
        normals[k + 2] = nz / length
      }
    }
    geometry.attributes.position!.needsUpdate = true
    geometry.attributes.normal!.needsUpdate = true
    turned = profile
  }

  const opacity = uniform(0)
  const material = new THREE.MeshStandardNodeMaterial({
    color: 0x8a919c,
    metalness: 1,
    transparent: true
  })
  // Fine rings along the axis, the marks a cutting tool leaves.
  material.roughnessNode = float(0.2).add(
    sin(uv().y.mul(1400)).mul(0.5).add(0.5).mul(0.22)
  )
  material.opacityNode = opacity

  const part = new THREE.Mesh(geometry, material)
  part.frustumCulled = false
  // `pose` leans and turns the part end-on. `part` spins about its own axis.
  const pose = new THREE.Group()
  pose.add(part)
  scene.add(pose)

  // --- a crossing: the page as particles ---------------------------------------

  // One particle for about every two pixels, on a grid. Where each one sits,
  // how far it strays and what colour it is are all worked out on the GPU from
  // its number and from `progress`. Nothing is stored per particle.
  const CELL = 2.2
  const MOST = 520_000
  const progress = uniform(0)
  const cover = uniform(0)
  const direction = uniform(1)
  const columns = uniform(1)
  const rows = uniform(1)
  const viewWidth = uniform(1)
  const cell = uniform(0.01)
  const groundFrom = uniform(new THREE.Color())
  const groundTo = uniform(new THREE.Color())
  const picture = (canvas: HTMLCanvasElement) => {
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.generateMipmaps = false
    map.minFilter = THREE.LinearFilter
    return map
  }
  const pictureFrom = picture(crossing.from)
  const pictureTo = picture(crossing.to)

  const number: any = instanceIndex.toFloat()
  const row: any = number.div(columns).floor()
  const column: any = number.sub(row.mul(columns))
  // Where the particle belongs: 0 to 1 across, 0 to 1 down.
  const home: any = vec2(column.add(0.5).div(columns), row.add(0.5).div(rows))
  const early: any = hash(instanceIndex)
  const heading: any = hash(instanceIndex.add(uint(9871)))
  const reach: any = hash(instanceIndex.add(uint(40503)))
  // Each particle leaves and returns on its own clock, so the page frays.
  const clock: any = progress.sub(early.mul(0.24)).div(0.76).clamp(0, 1)
  const away: any = sin(clock.mul(PI)).pow(1.5)
  const angle: any = heading.mul(Math.PI * 2).add(away.mul(2.6))
  const stray: any = vec2(cos(angle), sin(angle))
    .mul(reach.mul(0.42).add(0.06).mul(viewHeight))
    .add(vec2(direction.mul(viewWidth).mul(0.12), 0))
    .mul(away)
  // A canvas is stored top row first, and a texture is read bottom row first.
  const lookup: any = vec2(home.x, float(1).sub(home.y))
  const ink: any = mix(
    texture(pictureFrom, lookup),
    texture(pictureTo, lookup),
    smoothstep(0.42, 0.58, clock)
  )

  const dust = new THREE.SpriteNodeMaterial({ transparent: true, depthTest: false, depthWrite: false })
  dust.positionNode = vec3(
    home.x.sub(0.5).mul(viewWidth).add(stray.x),
    float(0.5).sub(home.y).mul(viewHeight).add(stray.y),
    0
  )
  dust.scaleNode = cell.mul(away.mul(1.1).add(1.08))
  // Scattered, the particles take a little of the layout-dye blue.
  dust.colorNode = (vec4(
    mix(ink.rgb, vec3(0.36, 0.47, 1), away.mul(0.45)),
    ink.a.mul(cover).mul(float(1).sub(away.mul(0.3)))
  ) as any).toVertexStage()
  const particles = new THREE.Sprite(dust)
  particles.frustumCulled = false
  particles.renderOrder = 2
  particles.visible = false
  scene.add(particles)

  // Behind the particles, one sheet in the ground of the page, changing from
  // the first page's ground to the second's.
  const sheetMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false })
  sheetMaterial.colorNode = mix(groundFrom, groundTo, smoothstep(0.3, 0.7, progress))
  sheetMaterial.opacityNode = cover
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sheetMaterial)
  sheet.frustumCulled = false
  sheet.renderOrder = -1
  sheet.visible = false
  scene.add(sheet)
  let painted = -1
  crossing.ready = true

  // --- frames -------------------------------------------------------------------

  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (width === 0 || height === 0) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const across = Math.ceil(width / CELL)
    const down = Math.min(Math.ceil(height / CELL), Math.floor(MOST / across))
    columns.value = across
    rows.value = down
    particles.count = across * down
    viewWidth.value = viewHeight * camera.aspect
    cell.value = viewHeight / down
    sheet.scale.set(viewWidth.value, viewHeight, 1)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  const timer = new THREE.Timer()
  let idle = 0
  renderer.setAnimationLoop(() => {
    timer.update()
    idle += Math.min(timer.getDelta(), 0.1) * 0.35

    if (Math.abs(rig.profile - turned) > 0.002) turn(rig.profile)

    const side = 1 - rig.endOn
    pose.position.set(
      rig.x * (viewHeight * camera.aspect) / 2,
      rig.y * viewHeight / 2,
      0
    )
    pose.rotation.set(
      rig.endOn * Math.PI / 2 + side * (0.22 - rig.pointerY * 0.12),
      0,
      side * (-0.32 + rig.pointerX * 0.14)
    )
    // End-on, the part is squashed along its axis so it reads as a disc.
    const size = rig.scale * (0.55 + 0.45 * rig.intro)
    pose.scale.set(size, size * (1 - 0.72 * rig.endOn), size)
    part.rotation.y = idle + rig.spin

    const shown = rig.opacity * rig.veil * rig.intro
    opacity.value = shown

    if (crossing.painted !== painted) {
      painted = crossing.painted
      // The pictures may have changed size, so their GPU copies are made again.
      pictureFrom.dispose()
      pictureTo.dispose()
      pictureFrom.needsUpdate = true
      pictureTo.needsUpdate = true
      groundFrom.value.set(crossing.groundFrom)
      groundTo.value.set(crossing.groundTo)
    }
    progress.value = crossing.progress
    cover.value = crossing.cover
    direction.value = crossing.direction
    particles.visible = sheet.visible = crossing.cover > 0.002
    part.visible = shown > 0.004
    renderer.render(scene, camera)
  })

  return {
    backend: (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true
      ? "WebGPU"
      : "WebGL 2",
    dispose: () => {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      crossing.ready = false
      geometry.dispose()
      dust.dispose()
      sheetMaterial.dispose()
      pictureFrom.dispose()
      pictureTo.dispose()
      material.dispose()
      pmrem.dispose()
      renderer.dispose()
    }
  }
}
