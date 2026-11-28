/**
 * The page, in Effect UI. The Model holds what the interface decides: which
 * work is in view, which photo is on top of the deck, whether the phone menu
 * is open, where a link wants to travel. Two mounts hand that to the motion:
 * `Choreograph` runs GSAP over the markup, `RunBackdrop` runs three.js on the
 * canvas. What they report comes back as Messages.
 */
import { Component, Head, Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Queue, Schema, Stream } from "effect"
import {
  CONTACT_PANEL,
  principles,
  footer,
  sections,
  services,
  steps,
  work
} from "./content.ts"
import type { StageEvent } from "./motion/choreography.ts"
import type { Backend } from "./motion/turnedPart.ts"

const DirectionSchema = Schema.Struct({
  menuOpen: Schema.Boolean,
  work: Schema.Number,
  deck: Schema.Number,
  travel: Schema.Struct({ panel: Schema.Number, count: Schema.Number })
})

export const Choreograph = Mount.makeStream(
  "Choreograph",
  { args: DirectionSchema },
  (root: HTMLElement, _direction, changes) =>
    Stream.callback<StageEvent>(Effect.fnUntraced(function*(queue) {
      const stage = yield* Effect.acquireRelease(
        Effect.promise(() =>
          import("./motion/choreography.ts").then((module) =>
            module.choreograph(root, (event) => {
              Queue.offerUnsafe(queue, event)
            })
          )
        ),
        (stage) => Effect.sync(() => stage.dispose())
      )
      yield* Stream.runForEach(
        changes,
        (direction) => Effect.sync(() => stage.direct(direction))
      ).pipe(Effect.forkScoped)
    }))
)

export const RunBackdrop = Mount.make(
  "RunBackdrop",
  {},
  (canvas: HTMLCanvasElement) =>
    Effect.gen(function*() {
      const part = yield* Effect.acquireRelease(
        Effect.promise(() =>
          import("./motion/turnedPart.ts")
            .then((module) => module.createTurnedPart(canvas))
            .catch(() => undefined)
        ),
        (part) => Effect.sync(() => part?.dispose())
      )
      return part?.backend ?? ("none" as const)
    })
)

export const AppModel = Schema.Struct({
  menuOpen: Schema.Boolean,
  work: Schema.Number,
  deck: Schema.Number,
  panel: Schema.Number,
  travel: Schema.Struct({ panel: Schema.Number, count: Schema.Number }),
  renderer: Schema.Literals(["starting", "WebGPU", "WebGL 2", "none"])
})
export type AppModel = typeof AppModel.Type

export const AppMessage = UiSchema.TaggedEnum({
  ClickedSection: { panel: Schema.Number },
  ClickedMenu: {},
  ClickedWorkStep: { by: Schema.Number },
  SettledWork: { index: Schema.Number },
  ClickedDeckStep: { by: Schema.Number },
  ChosePrinciple: { index: Schema.Number },
  EnteredPanel: { panel: Schema.Number },
  StartedBackdrop: { renderer: Schema.Literals(["WebGPU", "WebGL 2", "none"]) }
})

const wrap = (index: number, count: number) => ((index % count) + count) % count
const clamp = (index: number, count: number) => Math.min(count - 1, Math.max(0, index))

const rendererLine = (renderer: AppModel["renderer"]) => {
  switch (renderer) {
    case "starting":
      return "Starting the renderer."
    case "none":
      return "The steel part needs WebGPU or WebGL 2, and this browser has neither."
    default:
      return `The steel part is turned live by three.js on ${renderer}.`
  }
}

export const App = Html.component({
  name: "App",
  model: AppModel,
  message: AppMessage
}).make({
  init: () => ({
    menuOpen: false,
    work: 0,
    deck: 0,
    panel: 0,
    travel: { panel: 0, count: 0 },
    renderer: "starting" as const
  }),
  update: {
    ClickedSection: ($, { panel }) =>
      $.evolve({
        menuOpen: false,
        travel: { panel, count: $.model.travel.count + 1 }
      }),
    ClickedMenu: ($) => $.evolve({ menuOpen: (open) => !open }),
    ClickedWorkStep: ($, { by }) =>
      $.evolve({ work: (index) => clamp(index + by, work.length) }),
    SettledWork: ($, { index }) => $.evolve({ work: index }),
    ClickedDeckStep: ($, { by }) =>
      $.evolve({ deck: (index) => wrap(index + by, principles.length) }),
    ChosePrinciple: ($, { index }) => $.evolve({ deck: index }),
    EnteredPanel: ($, { panel }) => $.evolve({ panel }),
    StartedBackdrop: ($, { renderer }) => $.evolve({ renderer })
  },
  head: ({ model }) => [
    Head.title(
      model.panel === 0
        ? "Lathe, a software studio in Rotterdam"
        : `${sections.find((section) => section.panel === model.panel)?.name ?? "Contact"} at Lathe`
    )
  ],
  view: (h, model) => {
    // ✕ The mark a panel draws before anything else in it appears.
    const cross = () =>
      h.svg
        .class("cross")
        .attr("data-r", "x")
        .attr("viewBox", "0 0 24 24")
        .attr("aria-hidden", "true")
        .children(
          h.path.attr("d", "M3 3 21 21"),
          h.path.attr("d", "M21 3 3 21")
        )

    // A headline is set line by line, and each line rises out of its own mask.
    const lines = (...text: ReadonlyArray<string>) =>
      text.map((line) =>
        h.span.class("line").children(h.span.attr("data-r", "line").children(line))
      )

    const sectionLinks = (className: string) =>
      h.ul.class(className).children(
        ...sections.map((section) =>
          h.li.children(
            h.button
              .attr("type", "button")
              .attr("aria-current", model.panel === section.panel ? "true" : undefined)
              .on("click", AppMessage.ClickedSection({ panel: section.panel }))
              .children(section.name)
          )
        )
      )

    const stepButton = (label: string, glyph: string, message: typeof AppMessage.Type, off = false) =>
      h.button
        .class("step-button")
        .attr("type", "button")
        .attr("aria-label", label)
        .disabled(off)
        .on("click", message)
        .children(
          h.svg.attr("viewBox", "0 0 24 24").attr("aria-hidden", "true").children(
            h.path.attr("d", glyph)
          )
        )
    const LEFT = "M14 5 7 12l7 7M7 12h13"
    const RIGHT = "M10 5l7 7-7 7M17 12H4"

    const hero = h.section.class("panel", "panel-hero").attr("data-panel", "0").children(
      h.div.class("panel-bg"),
      h.div.class("panel-body").children(
      h.h1.children(...lines("Software,", "turned to", "tolerance.")),
      h.p.class("lede").attr("data-r", "fade").children(
        "Lathe is a software studio in Rotterdam. We design, build and run web and mobile products for companies that cannot afford a second attempt."
      ),
      h.div.class("actions").attr("data-r", "fade").children(
        h.button
          .class("button is-solid")
          .attr("type", "button")
          .on("click", AppMessage.ClickedSection({ panel: CONTACT_PANEL }))
          .children("Start a project"),
        h.button
          .class("button")
          .attr("type", "button")
          .on("click", AppMessage.ClickedSection({ panel: 2 }))
          .children("See the work")
      )
    )
    )

    const servicesPanel = h.section.class("panel", "panel-services").attr("data-panel", "1").children(
      h.div.class("panel-bg"),
      h.div.class("panel-body").children(
      h.div.class("column").children(
        cross(),
        h.h2.children(...lines("What we", "take on")),
        h.ul.class("services").children(
          ...services.map((service) =>
            h.li.class("service").children(
              h.span.class("rule").attr("data-r", "rule"),
              h.h3.attr("data-r", "fade").children(service.name),
              h.p.attr("data-r", "fade").children(service.detail)
            )
          )
        )
      )
    )
    )

    const workPanel = h.section.class("panel", "panel-work").attr("data-panel", "2").children(
      h.div.class("panel-bg"),
      h.div.class("panel-body").children(
      h.div.class("work-head").children(
        h.div.children(cross(), h.h2.children(...lines("Selected work"))),
        h.div.class("work-controls").attr("data-r", "fade").children(
          h.p.class("count").attr("aria-live", "polite").children(
            h.span.class("count-now").children(String(model.work + 1)),
            ` of ${work.length}`
          ),
          stepButton("Previous project", LEFT, AppMessage.ClickedWorkStep({ by: -1 }), model.work === 0),
          stepButton(
            "Next project",
            RIGHT,
            AppMessage.ClickedWorkStep({ by: 1 }),
            model.work === work.length - 1
          )
        )
      ),
      h.div.class("work-viewport").children(
        h.ul.class("work-track").children(
          ...work.map((project) =>
            h.li.class("work-card").children(
              h.div.class("frame").attr("data-r", "card").children(
                h.img.attr("src", project.image).attr("alt", project.alt).attr("draggable", "false")
              ),
              h.div.class("work-caption").attr("data-r", "fade").children(
                h.h3.children(project.name),
                h.p.children(project.client),
                h.p.class("year").children(project.year)
              )
            )
          )
        )
      )
    )
    )

    const processPanel = h.section.class("panel", "panel-process").attr("data-panel", "3").children(
      h.div.class("panel-bg"),
      h.div.class("panel-body").children(
      h.div.class("column").children(
        cross(),
        h.h2.children(...lines("Ten weeks,", "four moves")),
        h.p.class("lede").attr("data-r", "fade").children(
          "Every build runs to the same plan, so you always know which week you are in and what arrives on Friday."
        )
      ),
      h.ol.class("steps").children(
        ...steps.map((step, index) =>
          h.li.children(
            h.span.class("rule").attr("data-r", "rule"),
            h.p.class("step-number").attr("data-r", "fade").children(String(index + 1)),
            h.h3.attr("data-r", "fade").children(step.name),
            h.p.class("step-when").attr("data-r", "fade").children(step.when),
            h.p.attr("data-r", "fade").children(step.detail)
          )
        )
      )
    )
    )

    const studioPanel = h.section.class("panel", "panel-studio").attr("data-panel", "4").children(
      h.div.class("panel-bg"),
      h.div.class("panel-body").children(
      h.div.class("column").children(
        cross(),
        h.h2.children(...lines("Built to", "be trusted")),
        h.p.class("lede").attr("data-r", "fade").children(
          "Our software handles other people's money, schedules and records. Four rules hold on every project, whoever the client is."
        ),
        h.ol.class("principles").children(
          ...principles.map((principle, index) =>
            h.li.class("principle", index === model.deck && "is-shown").children(
              h.span.class("rule").attr("data-r", "rule"),
              h.h3.attr("data-r", "fade").children(
                h.button
                  .attr("type", "button")
                  .attr("aria-expanded", index === model.deck ? "true" : "false")
                  .on("click", AppMessage.ChosePrinciple({ index }))
                  .children(principle.name)
              ),
              h.div.class("principle-detail").attr("data-r", "fade").children(h.p.children(principle.detail))
            )
          )
        )
      ),
      h.div.class("deck").attr("data-r", "fade").children(
        h.div.class("deck-cards").children(
          ...principles.map((principle) =>
            h.div.class("deck-card").children(
              h.img.attr("src", principle.image).attr("alt", principle.alt).attr("draggable", "false")
            )
          )
        ),
        h.div.class("deck-controls").children(
          h.p.class("count").attr("aria-live", "polite").children(
            h.span.class("count-now").children(String(model.deck + 1)),
            ` of ${principles.length}`
          ),
          stepButton("Previous principle", LEFT, AppMessage.ClickedDeckStep({ by: -1 })),
          stepButton("Next principle", RIGHT, AppMessage.ClickedDeckStep({ by: 1 }))
        )
      )
    )
    )

    const contactPanel = h.section.class("panel", "panel-contact").attr("data-panel", "5").children(
      h.div.class("panel-bg"),
      h.div.class("panel-body").children(
      h.div.class("contact").children(
        cross(),
        h.h2.children(...lines("Have something", "that has to work?")),
        h.p.class("lede").attr("data-r", "fade").children(
          "Tell us what it is and when it is due. You will hear back from an engineer within one working day."
        ),
        h.a.class("button is-solid").attr("href", "mailto:hello@lathe.studio").attr("data-r", "fade").children(
          "hello@lathe.studio"
        )
      ),
      h.footer.class("foot").children(
        h.div.class("foot-columns").children(
          ...footer.map((column) =>
            h.div.children(
              h.span.class("rule").attr("data-r", "rule"),
              h.h3.attr("data-r", "fade").children(column.heading),
              ...column.lines.map((line) => h.p.attr("data-r", "fade").children(line))
            )
          ),
          h.div.children(
            h.span.class("rule").attr("data-r", "rule"),
            h.h3.attr("data-r", "fade").children("Colophon"),
            h.p.attr("role", "status").attr("data-r", "fade").children(rendererLine(model.renderer)),
            h.p.attr("data-r", "fade").children("© 2026 Lathe Studio B.V.")
          )
        ),
        h.p.class("wordmark").attr("aria-hidden", "true").children(
          ..."Lathe".split("").map((letter) =>
            h.span.class("line").children(h.span.attr("data-r", "char").children(letter))
          )
        )
      )
    )
    )

    // The drawn route, as a rail: a cross for each panel, a circle for each iris.
    const rail = h.div.class("rail").attr("aria-hidden", "true").children(
      h.span.class("rail-line").children(h.span.class("rail-fill")),
      ...["x", "o", "x", "x", "o", "x", "x", "o", "x"].map((mark) =>
        h.span.class("rail-mark", mark === "o" ? "is-circle" : "is-cross")
      )
    )

    return h.div
      .class("site")
      .onMount(
        Choreograph({
          menuOpen: model.menuOpen,
          work: model.work,
          deck: model.deck,
          travel: model.travel
        }).pipe(
          Mount.map((event): typeof AppMessage.Type | typeof Component.noop =>
            event._tag === "EnteredPanel"
              ? AppMessage.EnteredPanel({ panel: event.panel })
              : AppMessage.SettledWork({ index: event.index })
          )
        )
      )
      .children(
        h.header.class("top").children(
          h.button
            .class("brand")
            .attr("type", "button")
            .attr("aria-label", "Lathe, back to the top")
            .on("click", AppMessage.ClickedSection({ panel: 0 }))
            .children("Lathe"),
          h.nav.class("top-nav").attr("aria-label", "Sections").children(
            sectionLinks("top-links")
          ),
          h.button
            .class("button is-small top-cta")
            .attr("type", "button")
            .on("click", AppMessage.ClickedSection({ panel: CONTACT_PANEL }))
            .children("Start a project"),
          h.button
            .class("menu-toggle")
            .attr("type", "button")
            .attr("aria-expanded", model.menuOpen ? "true" : "false")
            .on("click", AppMessage.ClickedMenu())
            .children(model.menuOpen ? "Close" : "Menu")
        ),
        h.nav.class("menu").attr("aria-label", "Sections, full screen").children(
          sectionLinks("menu-links"),
          h.button
            .class("button is-solid")
            .attr("type", "button")
            .on("click", AppMessage.ClickedSection({ panel: CONTACT_PANEL }))
            .children("Start a project")
        ),
        rail,
        h.div.class("cursor").attr("aria-hidden", "true").children("Drag"),
        h.main.class("track").children(
          h.div.class("stage").children(
            h.canvas
              .class("backdrop")
              .attr("aria-hidden", "true")
              .onMount(
                RunBackdrop().pipe(
                  Mount.map((renderer: Backend | "none") =>
                    AppMessage.StartedBackdrop({ renderer })
                  )
                )
              ),
            hero,
            servicesPanel,
            workPanel,
            processPanel,
            studioPanel,
            contactPanel
          )
        )
      )
  }
})
