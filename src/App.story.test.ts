import { Story } from "@effect/ui/testing"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { App, AppMessage } from "./App.ts"
import { principles, work } from "./content.ts"

// A Story drives `update` alone: no browser, no GSAP, no three.js.
describe("App", () => {
  it.effect("a section link asks the motion to travel, and closes the menu", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { route: "" })
      s.send(AppMessage.ClickedMenu())
      assert.isTrue(s.model.menuOpen)
      s.send(AppMessage.ClickedSection({ panel: 3 }))
      assert.isFalse(s.model.menuOpen)
      assert.deepStrictEqual(s.model.travel, { panel: 3, count: 1 })
      // The same link again is a new request, so the count goes up.
      s.send(AppMessage.ClickedSection({ panel: 3 }))
      assert.strictEqual(s.model.travel.count, 2)
    }))

  it.effect("the work carousel stops at both ends", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { route: "" })
      s.send(AppMessage.ClickedWorkStep({ by: -1 }))
      assert.strictEqual(s.model.work, 0)
      for (let i = 0; i < work.length + 2; i++) {
        s.send(AppMessage.ClickedWorkStep({ by: 1 }))
      }
      assert.strictEqual(s.model.work, work.length - 1)
    }))

  it.effect("a drag that settles on a project becomes the Model's project", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { route: "" })
      s.send(AppMessage.SettledWork({ index: 4 }))
      assert.strictEqual(s.model.work, 4)
    }))

  it.effect("the deck goes round", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { route: "" })
      s.send(AppMessage.ClickedDeckStep({ by: -1 }))
      assert.strictEqual(s.model.deck, principles.length - 1)
      s.send(AppMessage.ClickedDeckStep({ by: 1 }))
      assert.strictEqual(s.model.deck, 0)
      // Choosing a principle by name puts its card on top.
      s.send(AppMessage.ChosePrinciple({ index: 2 }))
      assert.strictEqual(s.model.deck, 2)
    }))

  it.effect("follows the address to a case study and back", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { route: "work" })
      assert.strictEqual(s.model.route, "work")
      s.send(AppMessage.ChangedRoute({ route: "work-fungi" }))
      assert.strictEqual(s.model.route, "work-fungi")
      s.send(AppMessage.ChangedRoute({ route: "" }))
      assert.strictEqual(s.model.route, "")
    }))

  it.effect("records the panel in view and the renderer that started", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(App, { route: "" })
      assert.strictEqual(s.model.renderer, "starting")
      s.send(AppMessage.EnteredPanel({ panel: 2 }))
      s.send(AppMessage.StartedBackdrop({ renderer: "WebGPU" }))
      assert.strictEqual(s.model.panel, 2)
      assert.strictEqual(s.model.renderer, "WebGPU")
    }))
})
