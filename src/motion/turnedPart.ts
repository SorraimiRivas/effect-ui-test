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
import { along, pieces, smooth } from "./pieces.ts"
import { rig } from "./rig.ts"

export type Backend = "WebGPU" | "WebGL 2"

export interface TurnedPart {
  readonly backend: Backend
  readonly dispose: () => void
}

const AROUND = 96
const ALONG = 180
const LENGTH = 2.4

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
