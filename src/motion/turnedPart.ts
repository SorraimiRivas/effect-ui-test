/**
 * The three.js side: one steel part, turned on a lathe, drawn by a WebGPU
 * renderer on a transparent canvas that sits between each panel's ground and
 * its words. Its shape and place come from `rig`, which the scroll timeline
 * drives. Nothing here knows about GSAP or Effect UI.
 */
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { float, sin, uniform, uv } from "three/tsl"
import * as THREE from "three/webgpu"
import { rig } from "./rig.ts"

export type Backend = "WebGPU" | "WebGL 2"

export interface TurnedPart {
  readonly backend: Backend
  readonly dispose: () => void
}

const AROUND = 96
const ALONG = 180
const LENGTH = 2.4

const bump = (t: number, at: number, width: number) =>
  Math.exp(-(((t - at) / width) ** 2))
const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Radius along the axis, t from 0 (bottom) to 1 (top). One per panel. */
const profiles: ReadonlyArray<(t: number) => number> = [
  // A baluster: foot, belly, collar, cap.
  (t) =>
    0.2 + 0.5 * bump(t, 0.04, 0.05) + 0.4 * bump(t, 0.33, 0.14) +
    0.2 * bump(t, 0.66, 0.035) + 0.34 * bump(t, 0.9, 0.07),
  // A finned heat sink.
  (t) => 0.26 + 0.44 * smooth(0.3, 0.5, Math.abs(((t * 8) % 1) - 0.5) * 2),
  // A capsule.
  (t) => 0.6 * Math.pow(1 - Math.pow(Math.abs(2 * t - 1), 3.2), 0.5),
  // A lead screw with a collar at each end.
  (t) =>
    0.3 + 0.09 * Math.sin(t * Math.PI * 2 * 15) + 0.34 * bump(t, 0.06, 0.035) +
    0.34 * bump(t, 0.94, 0.035),
  // A bobbin.
  (t) => 0.2 + 0.62 * Math.pow(Math.abs(2 * t - 1), 2.4),
  // A flywheel: a hub, a web, a heavy rim.
  (t) => 0.22 + 1.0 * bump(t, 0.5, 0.06) + 0.12 * bump(t, 0.5, 0.2)
]

const sampled = profiles.map((profile) =>
  Float32Array.from({ length: ALONG + 1 }, (_, i) => {
    const t = i / ALONG
    // Close both ends, so the part is a solid.
    return profile(t) * smooth(0, 0.012, t) * smooth(1, 0.988, t)
  })
)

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
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.95

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60)
  camera.position.z = 10
  const viewHeight = 2 * camera.position.z * Math.tan((15 * Math.PI) / 180)

  // Steel needs something to reflect.
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.55
  room.dispose()

  // One cold light from behind, the colour of layout dye, and a white key.
  const dye = new THREE.DirectionalLight(0x3d5cff, 9)
  dye.position.set(-4, 1.5, -3)
  const key = new THREE.DirectionalLight(0xffffff, 1.4)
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

  const radii = new Float32Array(ALONG + 1)
  let turned = -1
  const turn = (profile: number) => {
    const clamped = Math.min(sampled.length - 1, Math.max(0, profile))
    const from = sampled[Math.floor(clamped)]!
    const to = sampled[Math.ceil(clamped)]!
    const mix = clamped - Math.floor(clamped)
    for (let i = 0; i <= ALONG; i++) {
      radii[i] = from[i]! + (to[i]! - from[i]!) * mix
    }
    const dy = LENGTH / ALONG
    for (let i = 0; i <= ALONG; i++) {
      const radius = radii[i]!
      const slope = (radii[Math.min(ALONG, i + 1)]! - radii[Math.max(0, i - 1)]!) /
        (2 * dy)
      const inverse = 1 / Math.hypot(1, slope)
      const y = (i / ALONG - 0.5) * LENGTH
      for (let j = 0; j <= AROUND; j++) {
        const angle = (j / AROUND) * Math.PI * 2
        const k = (i * (AROUND + 1) + j) * 3
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)
        positions[k] = cos * radius
        positions[k + 1] = y
        positions[k + 2] = sin * radius
        normals[k] = cos * inverse
        normals[k + 1] = -slope * inverse
        normals[k + 2] = sin * inverse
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

  // --- frames -------------------------------------------------------------------

  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (width === 0 || height === 0) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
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
    pose.scale.set(rig.scale, rig.scale * (1 - 0.72 * rig.endOn), rig.scale)
    part.rotation.y = idle + rig.spin

    opacity.value = rig.opacity
    part.visible = rig.opacity > 0.004
    renderer.render(scene, camera)
  })

  return {
    backend: (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true
      ? "WebGPU"
      : "WebGL 2",
    dispose: () => {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      geometry.dispose()
      material.dispose()
      pmrem.dispose()
      renderer.dispose()
    }
  }
}
