import { Story } from "@effect/ui/testing"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { App, AppMessage } from "./App.ts"
import { initialValues } from "./specimens.ts"

// A Story drives `update` alone: no browser, no renderer, no three.js.
describe("App", () => {
  it.effect("starts on Lorenz, running, with its published values", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { reducedMotion: false })
      assert.strictEqual(s.model.specimen, "lorenz")
      assert.isTrue(s.model.running)
      assert.deepStrictEqual(s.model.values, [10, 28, 2.67])
    }))

  it.effect("starts paused for someone who asked for less motion", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { reducedMotion: true })
      assert.isFalse(s.model.running)
      s.send(AppMessage.ClickedTogglePlay())
      assert.isTrue(s.model.running)
    }))

  it.effect("changes one parameter and restores them all", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { reducedMotion: false })
      s.send(AppMessage.ChangedParameter({ index: 1, value: 14 }))
      assert.deepStrictEqual(s.model.values, [10, 14, 2.67])
      s.send(AppMessage.ClickedRestoreParameters())
      assert.deepStrictEqual(s.model.values, initialValues("lorenz"))
    }))

  it.effect("choosing another attractor swaps in its own values", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { reducedMotion: false })
      s.send(AppMessage.ChangedParameter({ index: 0, value: 3 }))
      s.send(AppMessage.ChoseSpecimen({ specimen: "thomas" }))
      assert.strictEqual(s.model.specimen, "thomas")
      assert.deepStrictEqual(s.model.values, initialValues("thomas"))
    }))

  it.effect("starting over keeps the settings and bumps the generation", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { reducedMotion: false })
      s.send(AppMessage.ChosePoints({ points: 1048576 }))
      s.send(AppMessage.ClickedStartOver())
      assert.strictEqual(s.model.generation, 1)
      assert.strictEqual(s.model.points, 1048576)
    }))
})
