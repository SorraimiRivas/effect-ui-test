/**
 * The one thing GSAP and three.js share: a plain object. The scroll timeline
 * tweens these numbers, and the renderer reads them every frame.
 */
export interface Rig {
  /** Position, as a fraction of half the viewport: -1 is the left edge. */
  x: number
  y: number
  /** Size, where 1 is about 45% of the viewport's height. */
  scale: number
  /** 0 shows the part side-on. 1 points its axis at the camera: a circle. */
  endOn: number
  /** Which profile is on the lathe. Fractions blend two profiles. */
  profile: number
  /** Extra turns about its own axis, in radians, on top of the idle spin. */
  spin: number
  opacity: number
  /** 1 normally. A crossing takes it to 0 so the part is not seen jumping. */
  veil: number
  /** 0 to 1 once, as the page opens: the part fades in and grows to size. */
  intro: number
  /** Where the pointer is, -1 to 1, for a slight lean toward it. */
  pointerX: number
  pointerY: number
}

export const rig: Rig = {
  x: 0.52,
  y: -0.02,
  scale: 0.7,
  endOn: 0,
  profile: 0,
  spin: 0,
  opacity: 0,
  veil: 1,
  intro: 1,
  pointerX: 0,
  pointerY: 0
}
