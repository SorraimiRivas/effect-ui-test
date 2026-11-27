/**
 * The canvas and the line under it that says how it is being drawn.
 *
 * The settings arrive as props from `App`. This component's own Model holds
 * only what the scene reports back: which backend it got, and how fast it
 * runs. The three.js scene itself lives in a mount, so it is created once and
 * then follows the props without being rebuilt.
 */
import { Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"
import type { SceneEvent } from "./scene/attractorScene.ts"
import { Settings } from "./specimens.ts"

export const RunAttractor = Mount.makeStream(
  "RunAttractor",
  { args: Settings },
  (canvas: HTMLCanvasElement, _settings, changes) =>
    Stream.callback<SceneEvent>(Effect.fnUntraced(function*(queue) {
      const emit = (event: SceneEvent) => {
        Queue.offerUnsafe(queue, event)
      }
      // three.js loads in a chunk of its own, after the page has painted.
      const scene = yield* Effect.acquireRelease(
        Effect.promise(() =>
          import("./scene/attractorScene.ts").then((module) =>
            module.createAttractorScene(canvas, emit)
          )
        ),
        (scene) => Effect.sync(() => scene?.dispose())
      )
      if (scene === undefined) return
      // `changes` starts with the current settings, then gives each new one.
      yield* Stream.runForEach(
        changes,
        (settings) => Effect.sync(() => scene.apply(settings))
      ).pipe(Effect.forkScoped)
    }))
)

export const StageMessage = UiSchema.TaggedEnum({
  StartedScene: { backend: Schema.Literals(["WebGPU", "WebGL 2"]) },
  MeasuredFrameRate: { framesPerSecond: Schema.Number },
  FailedScene: { reason: Schema.String }
})

const Status = Schema.Union([
  Schema.TaggedStruct("Starting", {}),
  Schema.TaggedStruct("Drawing", {
    backend: Schema.Literals(["WebGPU", "WebGL 2"]),
    framesPerSecond: Schema.Number
  }),
  Schema.TaggedStruct("Failed", { reason: Schema.String })
])
type Status = typeof Status.Type

const toMessage = (event: SceneEvent) => {
  switch (event._tag) {
    case "Started":
      return StageMessage.StartedScene({ backend: event.backend })
    case "Measured":
      return StageMessage.MeasuredFrameRate({
        framesPerSecond: event.framesPerSecond
      })
    case "Failed":
      return StageMessage.FailedScene({ reason: event.reason })
  }
}

const pointCount = new Intl.NumberFormat("en")

const describe = (status: Status, points: number): string => {
  switch (status._tag) {
    case "Starting":
      return "Loading three.js and starting the renderer."
    case "Drawing": {
      const rate = status.framesPerSecond > 1
        ? ` at ${status.framesPerSecond} frames a second`
        : status.framesPerSecond === 1
        ? " at 1 frame a second"
        : ""
      return `${pointCount.format(points)} points moved and drawn by three.js on ${status.backend}${rate}.`
    }
    case "Failed":
      return `The renderer could not start, so there is nothing to draw. ${status.reason}`
  }
}

export const Stage = Html.component({
  name: "Stage",
  props: Settings,
  model: Schema.Struct({ status: Status }),
  message: StageMessage
}).make({
  init: () => ({ status: { _tag: "Starting" as const } }),
  update: {
    StartedScene: ($, { backend }) =>
      $.evolve({
        status: { _tag: "Drawing" as const, backend, framesPerSecond: 0 }
      }),
    MeasuredFrameRate: ($, { framesPerSecond }) =>
      $.model.status._tag === "Drawing"
        ? $.evolve({ status: { ...$.model.status, framesPerSecond } })
        : $.evolve({}),
    FailedScene: ($, { reason }) =>
      $.evolve({ status: { _tag: "Failed" as const, reason } })
  },
  view: (h, model) =>
    h.div.class("stage").children(
      h.canvas
        .class("stage-canvas")
        .attr("role", "img")
        .attr(
          "aria-label",
          "Points tracing the attractor. Drag to turn it, scroll to zoom."
        )
        .onMount(RunAttractor(h.props).pipe(Mount.map(toMessage))),
      h.p
        .class("stage-status", model.status._tag === "Failed" && "is-failed")
        .attr("role", "status")
        .children(describe(model.status, h.props.points))
    )
})
