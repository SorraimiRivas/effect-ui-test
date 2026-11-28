/**
 * The six chess pieces, as numbers. three.js turns them into solids
 * (`turnedPart.ts`) and the page draws their outlines as small marks, so the
 * mark beside a heading is the same shape as the piece on that panel.
 */
export const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Reads a value off a list of [height, value] points, in straight lines. */
export type Points = ReadonlyArray<readonly [number, number]>
export const along = (points: Points, t: number) => {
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
export interface Piece {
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
export const pieces: ReadonlyArray<Piece> = [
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

/** The piece seen from the side, as an SVG path in a 100 by 120 box, standing on the bottom edge. */
export const outline = (index: number): string => {
  const piece = pieces[index]!
  const STEPS = 90
  const right: Array<string> = []
  const left: Array<string> = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    const closed = smooth(0, 0.012, t) * smooth(1, 0.985, t)
    const deep = along(piece.deep, t) * closed
    const lean = piece.lean === undefined ? 0 : along(piece.lean, t)
    const tilt = piece.tilt === undefined ? 0 : along(piece.tilt, t)
    // The same box for every piece, so they stand on one line at their true heights.
    const y = (edge: number) => (118 - (t * 2.4 * piece.height + edge * tilt) * 47).toFixed(1)
    right.push(`${(50 + (lean + deep) * 62).toFixed(1)} ${y(deep)}`)
    left.push(`${(50 + (lean - deep) * 62).toFixed(1)} ${y(-deep)}`)
  }
  return `M${right.join("L")}L${left.reverse().join("L")}Z`
}
