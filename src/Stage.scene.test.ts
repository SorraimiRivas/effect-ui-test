import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { initialValues, type Settings } from "./specimens.ts"
import { RunAttractor, Stage } from "./Stage.ts"

const settings: Settings = {
  specimen: "lorenz",
  values: initialValues("lorenz"),
  points: 262144,
  speed: 1,
  running: true,
  generation: 0,
  reducedMotion: false
}

const status = HtmlLocator.role("status")

// A Scene renders the view but runs no mounts, so three.js never loads. The
// test names the mount by its definition and plays the scene's part itself.
describe("Stage", () => {
  it.effect("hands the settings to the scene and reports what it says back", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Stage, settings)
      s.expectMount(RunAttractor(settings))
        .expect(status).toHaveText(/Loading three\.js/)
        .mounted(RunAttractor, { _tag: "Started", backend: "WebGPU" })
        .expect(status).toHaveText(/262,144 points .* on WebGPU\.$/)
        .mounted(RunAttractor, { _tag: "Measured", framesPerSecond: 60 })
        .expect(status).toHaveText(/on WebGPU at 60 frames a second\.$/)
    }))

  it.effect("says so when the renderer cannot start", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Stage, settings)
      s.expectMount(RunAttractor(settings))
        .mounted(RunAttractor, { _tag: "Failed", reason: "No adapter." })
        .expect(status).toHaveText(/could not start.*No adapter\./)
    }))
})
