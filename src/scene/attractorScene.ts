/**
 * The three.js side: a WebGPU renderer, a compute pass that moves every point
 * along the chosen system each frame, and one instanced sprite that draws them.
 *
 * Nothing here knows about Effect UI. `Stage.ts` creates a scene on a canvas,
 * calls `apply` whenever the settings change, and listens to `SceneEvent`s.
 */
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import {
  color,
  Fn,
  float,
  hash,
  If,
  instancedArray,
  instanceIndex,
  mix,
  sin,
  smoothstep,
  uint,
  uniform,
  uv,
  vec3,
  vec4
} from "three/tsl"
import * as THREE from "three/webgpu"
import type { Settings, SpecimenId } from "../specimens.ts"

export type SceneEvent =
  | { readonly _tag: "Started"; readonly backend: "WebGPU" | "WebGL 2" }
  | { readonly _tag: "Measured"; readonly framesPerSecond: number }
  | { readonly _tag: "Failed"; readonly reason: string }

export interface AttractorScene {
  readonly apply: (settings: Settings) => void
  readonly dispose: () => void
}

// TSL nodes are typed loosely on purpose: their generated types are much
// stricter than the fluent API they describe.
type Node = any

interface System {
  /** The velocity at `p`, given the parameters `k` (a vec4). */
  readonly field: (p: Node, k: Node) => Node
  /** Where the camera starts, chosen to show this shape at its clearest. */
  readonly eye: readonly [number, number, number]
  /** Where to look, and how much to shrink it to fit a unit sphere. */
  readonly center: readonly [number, number, number]
  readonly scale: number
  /** Points start in a cube of this size around `seed`. */
  readonly seed: readonly [number, number, number]
  readonly seedSize: number
  /** A point this far from `center` has escaped and is set down again. */
  readonly bound: number
  /** Simulated time per frame at normal speed. */
  readonly step: number
  /** The speed that draws as white. */
  readonly fast: number
}

const systems: Record<SpecimenId, System> = {
  lorenz: {
    field: (p, k) =>
      vec3(
        k.x.mul(p.y.sub(p.x)),
        p.x.mul(k.y.sub(p.z)).sub(p.y),
        p.x.mul(p.y).sub(k.z.mul(p.z))
      ),
    eye: [3.4, 0.9, 3.4],
    center: [0, 0, 25],
    scale: 1 / 27,
    // Away from the two fixed points, where a point would linger for a minute.
    seed: [0, 0, 20],
    seedSize: 10,
    bound: 400,
    step: 0.0045,
    fast: 170
  },
  rossler: {
    field: (p, k) =>
      vec3(
        p.y.negate().sub(p.z),
        p.x.add(k.x.mul(p.y)),
        k.y.add(p.z.mul(p.x.sub(k.z)))
      ),
    eye: [1.4, 1.5, 4.5],
    center: [0.5, -0.5, 9],
    scale: 1 / 15,
    seed: [0, 0, 1],
    seedSize: 11,
    bound: 90,
    step: 0.028,
    fast: 16
  },
  thomas: {
    field: (p, k) =>
      vec3(
        sin(p.y).sub(k.x.mul(p.x)),
        sin(p.z).sub(k.x.mul(p.y)),
        sin(p.x).sub(k.x.mul(p.z))
      ),
    eye: [1.2, 0.8, 4.7],
    center: [0, 0, 0],
    scale: 1 / 4.9,
    seed: [0, 0, 0],
    seedSize: 8,
    bound: 60,
    step: 0.085,
    fast: 1.5
  },
  halvorsen: {
    field: (p, k) =>
      vec3(
        k.x.negate().mul(p.x).sub(p.y.mul(4)).sub(p.z.mul(4)).sub(p.y.mul(p.y)),
        k.x.negate().mul(p.y).sub(p.z.mul(4)).sub(p.x.mul(4)).sub(p.z.mul(p.z)),
        k.x.negate().mul(p.z).sub(p.x.mul(4)).sub(p.y.mul(4)).sub(p.x.mul(p.x))
      ),
    eye: [1.2, 0.8, 4.7],
    center: [-2.4, -2.4, -2.4],
    scale: 1 / 12.5,
    seed: [-3, -3, -3],
    seedSize: 7,
    bound: 45,
    step: 0.0048,
    fast: 95
  },
  aizawa: {
    // a = k.x, d = k.y, e = k.z, f = k.w. b and c stay at 0.7 and 0.6.
    field: (p, k) => {
      const lift = p.z.sub(0.7)
      const ring = p.x.mul(p.x).add(p.y.mul(p.y))
      return vec3(
        lift.mul(p.x).sub(k.y.mul(p.y)),
        k.y.mul(p.x).add(lift.mul(p.y)),
        float(0.6)
          .add(k.x.mul(p.z))
          .sub(p.z.mul(p.z).mul(p.z).div(3))
          .sub(ring.mul(k.z.mul(p.z).add(1)))
          .add(k.w.mul(p.z).mul(p.x).mul(p.x).mul(p.x))
      )
    },
    eye: [0.6, 1.3, 4.7],
    center: [0, 0, 0.65],
    scale: 1 / 1.75,
    seed: [0, 0, 0.5],
    seedSize: 1.6,
    bound: 7,
    step: 0.015,
    fast: 5.5
  }
}

const MAX_POINTS = 1_048_576
const GROUND = "#0a2a4d"
const SLOW = "#2f7fc4"
const FAST = "#f1f8fc"

const randomSeed = () => Math.floor(Math.random() * 0xffffff)

const look = (points: number) =>
  points > 600_000
    ? { size: 0.0045, opacity: 0.05 }
    : points > 150_000
    ? { size: 0.007, opacity: 0.14 }
    : { size: 0.011, opacity: 0.35 }

export const createAttractorScene = async (
  canvas: HTMLCanvasElement,
  emit: (event: SceneEvent) => void
): Promise<AttractorScene | undefined> => {
  let renderer: THREE.WebGPURenderer
  try {
    renderer = new THREE.WebGPURenderer({ canvas, antialias: false })
    await renderer.init()
  } catch (cause) {
    emit({
      _tag: "Failed",
      reason: cause instanceof Error ? cause.message : String(cause)
    })
    return undefined
  }
  renderer.setClearColor(GROUND)
  emit({
    _tag: "Started",
    backend: (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true
      ? "WebGPU"
      : "WebGL 2"
  })

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 50)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.enablePan = false
  controls.minDistance = 1.2
  controls.maxDistance = 9
  controls.autoRotateSpeed = 0.5

  // --- state on the GPU -----------------------------------------------------

  const positions: Node = instancedArray(MAX_POINTS, "vec3")
  const speeds: Node = instancedArray(MAX_POINTS, "float")

  const parameters = uniform(new THREE.Vector4())
  const timeStep = uniform(0)
  const seedOffset = uniform(randomSeed(), "uint")

  const seedPosition = (system: System): Node =>
    vec3(
      hash(instanceIndex.add(seedOffset)),
      hash(instanceIndex.add(seedOffset).add(uint(7919))),
      hash(instanceIndex.add(seedOffset).add(uint(104729)))
    )
      .sub(0.5)
      .mul(system.seedSize)
      .add(vec3(...system.seed))

  // Compute passes are compiled per system and point count, the first time
  // each pair is shown.
  const passes = new Map<string, { readonly place: Node; readonly move: Node }>()
  const passesFor = (id: SpecimenId, points: number) => {
    const key = `${id}:${points}`
    const known = passes.get(key)
    if (known !== undefined) return known
    const system = systems[id]

    const place = Fn(() => {
      positions.element(instanceIndex).assign(seedPosition(system))
      speeds.element(instanceIndex).assign(0)
    })().compute(points)

    const move = Fn(() => {
      const position = positions.element(instanceIndex)
      // Midpoint method: sample the field half a step ahead and move by that.
      const first: Node = system.field(position, parameters)
      const halfway: Node = position.add(first.mul(timeStep.mul(0.5))).toVar()
      const velocity: Node = system.field(halfway, parameters).toVar()
      position.addAssign(velocity.mul(timeStep))
      speeds.element(instanceIndex).assign(velocity.length().div(system.fast))
      If(
        position.sub(vec3(...system.center)).length().greaterThan(system.bound),
        () => {
          position.assign(seedPosition(system))
        }
      )
    })().compute(points)

    const made = { place, move }
    passes.set(key, made)
    return made
  }

  // --- drawing --------------------------------------------------------------

  const viewCenter = uniform(new THREE.Vector3())
  const viewScale = uniform(1)
  const pointSize = uniform(0.0075)
  const pointOpacity = uniform(0.36)

  const material = new THREE.SpriteNodeMaterial({
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    transparent: true
  })
  // The systems are written with z up. three.js has y up.
  const centered: Node = positions.toAttribute().sub(viewCenter).mul(viewScale)
  material.positionNode = vec3(centered.x, centered.z, centered.y.negate())
  material.scaleNode = pointSize
  material.colorNode = Fn(() => {
    const speed: Node = speeds.toAttribute()
    const tone = mix(
      color(SLOW),
      color(FAST),
      smoothstep(0.05, 1, speed)
    )
    const fromCenter: Node = uv().sub(0.5).length()
    const disc = smoothstep(0.5, 0.15, fromCenter)
    return vec4(tone, disc.mul(pointOpacity))
  })()

  const sprite = new THREE.Sprite(material)
  sprite.frustumCulled = false
  scene.add(sprite)

  // --- following the settings ----------------------------------------------

  let current: Settings | undefined
  let active: { readonly place: Node; readonly move: Node } | undefined
  let system = systems.lorenz
  // Steps to run before the next frame, so a paused scene still shows the
  // shape and not the cube the points start in.
  let warmUp = 0

  const apply = (next: Settings) => {
    const previous = current
    current = next
    system = systems[next.specimen]
    const replaced = previous === undefined ||
      previous.specimen !== next.specimen ||
      previous.points !== next.points
    if (replaced) {
      active = passesFor(next.specimen, next.points)
      viewCenter.value.set(...system.center)
      viewScale.value = system.scale
      sprite.count = next.points
      const { opacity, size } = look(next.points)
      pointSize.value = size
      pointOpacity.value = opacity
    }
    if (previous?.specimen !== next.specimen) {
      camera.position.set(...system.eye)
      controls.target.set(0, 0, 0)
      controls.update()
    }
    const [a = 0, b = 0, c = 0, d = 0] = next.values
    parameters.value.set(a, b, c, d)
    if (replaced || previous?.generation !== next.generation) {
      seedOffset.value = randomSeed()
      renderer.compute(active!.place)
      warmUp = next.running ? 0 : 900
    }
    controls.autoRotate = next.running && !next.reducedMotion
  }

  // --- the frame loop -------------------------------------------------------

  const resize = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (width === 0 || height === 0) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    // Keep the whole shape in a tall, narrow canvas.
    camera.fov = width < height ? 34 * Math.min(height / width, 1.7) : 34
    // On a wide plate the caption sits bottom left and the controls bottom
    // right, so the shape is drawn a little right of and above the middle.
    if (width >= 960) {
      camera.setViewOffset(width, height, -0.055 * width, 0.03 * height, width, height)
    } else {
      camera.clearViewOffset()
    }
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  const advance = (stepSize: number, times: number) => {
    timeStep.value = stepSize
    for (let i = 0; i < times; i++) {
      seedOffset.value = randomSeed()
      renderer.compute(active!.move)
    }
  }

  const timer = new THREE.Timer()
  let frames = 0
  let measuredAt = performance.now()
  let reported = -1

  renderer.setAnimationLoop(() => {
    timer.update()
    if (current !== undefined && active !== undefined) {
      if (warmUp > 0) {
        advance(system.step, warmUp)
        warmUp = 0
      }
      if (current.running) {
        // A frame's worth of time, capped for the first frame after a hidden tab.
        const frame = Math.min(timer.getDelta(), 1 / 30) * 60
        const times = Math.max(1, Math.round(current.speed))
        advance(system.step * frame * Math.min(current.speed, 1), times)
      }
    }
    controls.update()
    renderer.render(scene, camera)

    frames += 1
    const now = performance.now()
    if (now - measuredAt >= 1000) {
      const framesPerSecond = Math.round((frames * 1000) / (now - measuredAt))
      frames = 0
      measuredAt = now
      if (framesPerSecond !== reported) {
        reported = framesPerSecond
        emit({ _tag: "Measured", framesPerSecond })
      }
    }
  })

  return {
    apply,
    dispose: () => {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      controls.dispose()
      material.dispose()
      renderer.dispose()
    }
  }
}
