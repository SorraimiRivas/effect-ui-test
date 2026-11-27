import { Schema } from "effect"

export const SpecimenId = Schema.Literals([
  "lorenz",
  "rossler",
  "thomas",
  "halvorsen",
  "aizawa"
])
export type SpecimenId = typeof SpecimenId.Type

export interface Parameter {
  /** The symbol as it appears in the equations. */
  readonly symbol: string
  /** How a screen reader names the slider. */
  readonly name: string
  readonly min: number
  readonly max: number
  readonly step: number
  readonly initial: number
}

export interface Specimen {
  readonly id: SpecimenId
  readonly name: string
  readonly credit: string
  readonly equations: readonly [string, string, string]
  readonly note: string
  /** Up to four. The scene reads them in this order. */
  readonly parameters: ReadonlyArray<Parameter>
}

export const specimens: ReadonlyArray<Specimen> = [
  {
    id: "lorenz",
    name: "Lorenz",
    credit: "Edward Lorenz, 1963",
    equations: ["ẋ = σ(y − x)", "ẏ = x(ρ − z) − y", "ż = xy − βz"],
    note:
      "Found in a stripped-down model of air warming and rising. Two points that start side by side end up on opposite wings, which is why weather forecasts run out after a couple of weeks.",
    parameters: [
      { symbol: "σ", name: "sigma", min: 1, max: 20, step: 0.1, initial: 10 },
      { symbol: "ρ", name: "rho", min: 0, max: 60, step: 0.1, initial: 28 },
      { symbol: "β", name: "beta", min: 0.5, max: 5, step: 0.01, initial: 2.67 }
    ]
  },
  {
    id: "rossler",
    name: "Rössler",
    credit: "Otto Rössler, 1976",
    equations: ["ẋ = −y − z", "ẏ = x + ay", "ż = b + z(x − c)"],
    note:
      "Built to be the simplest chaos there is: one nonlinear term, zx. Points spiral outward in a flat band, get lifted, and fold back to the middle.",
    parameters: [
      { symbol: "a", name: "a", min: 0, max: 0.38, step: 0.005, initial: 0.2 },
      { symbol: "b", name: "b", min: 0.05, max: 1, step: 0.005, initial: 0.2 },
      { symbol: "c", name: "c", min: 2, max: 10, step: 0.05, initial: 5.7 }
    ]
  },
  {
    id: "thomas",
    name: "Thomas",
    credit: "René Thomas, 1999",
    equations: ["ẋ = sin y − bx", "ẏ = sin z − by", "ż = sin x − bz"],
    note:
      "Swap x for y for z and nothing changes. The single number b works like friction: turn it down and the paths wander through a lattice with no end.",
    parameters: [
      { symbol: "b", name: "b", min: 0.05, max: 0.35, step: 0.001, initial: 0.208 }
    ]
  },
  {
    id: "halvorsen",
    name: "Halvorsen",
    credit: "Arne Dehli Halvorsen",
    equations: [
      "ẋ = −ax − 4y − 4z − y²",
      "ẏ = −ay − 4z − 4x − z²",
      "ż = −az − 4x − 4y − x²"
    ],
    note:
      "Three identical lobes, each feeding the next. Lower a and the lobes swell until the points escape and have to be set down again.",
    parameters: [
      { symbol: "a", name: "a", min: 1.3, max: 2.4, step: 0.005, initial: 1.89 }
    ]
  },
  {
    id: "aizawa",
    name: "Aizawa",
    credit: "Yoji Aizawa",
    equations: [
      "ẋ = (z − b)x − dy",
      "ẏ = dx + (z − b)y",
      "ż = c + az − z³⁄3 − (x² + y²)(1 + ez) + fzx³"
    ],
    note:
      "A ball with a tube through it. Points circle the outside, drop down the axis, and are thrown back out to the skin.",
    parameters: [
      { symbol: "a", name: "a", min: 0.6, max: 1, step: 0.005, initial: 0.95 },
      { symbol: "d", name: "d", min: 1, max: 6, step: 0.05, initial: 3.5 },
      { symbol: "e", name: "e", min: 0, max: 0.6, step: 0.005, initial: 0.25 },
      { symbol: "f", name: "f", min: 0, max: 0.3, step: 0.005, initial: 0.1 }
    ]
  }
]

export const specimenOf = (id: SpecimenId): Specimen =>
  specimens.find((specimen) => specimen.id === id)!

export const initialValues = (id: SpecimenId): ReadonlyArray<number> =>
  specimenOf(id).parameters.map((parameter) => parameter.initial)

export const pointChoices = [65_536, 262_144, 1_048_576] as const
export const Points = Schema.Literals(pointChoices)
export type Points = typeof Points.Type

export const speedChoices = [0.5, 1, 2] as const
export const Speed = Schema.Literals(speedChoices)
export type Speed = typeof Speed.Type

/** What the scene needs to draw. The interface owns it and the scene follows. */
export const Settings = Schema.Struct({
  specimen: SpecimenId,
  values: Schema.Array(Schema.Number),
  points: Points,
  speed: Speed,
  running: Schema.Boolean,
  /** Goes up by one each time the points are set down again. */
  generation: Schema.Number,
  reducedMotion: Schema.Boolean
})
export type Settings = typeof Settings.Type
