/**
 * The page, in Effect UI. The Model holds what the interface decides: which
 * work is in view, which photo is on top of the deck, whether the phone menu
 * is open, where a link wants to travel. Two mounts hand that to the motion:
 * `Choreograph` runs GSAP over the markup, `RunBackdrop` runs three.js on the
 * canvas. What they report comes back as Messages.
 */
import { Component, Head, Mount, Subscription, UiSchema } from "@effect/ui"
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
import { CaseStudies } from "./CaseStudies.ts"
import type { StageEvent } from "./motion/choreography.ts"
import { outline } from "./motion/pieces.ts"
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
  renderer: Schema.Literals(["starting", "WebGPU", "WebGL 2", "none"]),
  route: Schema.String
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
  StartedBackdrop: { renderer: Schema.Literals(["WebGPU", "WebGL 2", "none"]) },
  ChangedRoute: { route: Schema.String }
})

const wrap = (index: number, count: number) => ((index % count) + count) % count
const clamp = (index: number, count: number) => Math.min(count - 1, Math.max(0, index))

const rendererLine = (renderer: AppModel["renderer"]) => {
  switch (renderer) {
    case "starting":
      return "Starting the renderer."
    case "none":
      return "The chess pieces need WebGPU or WebGL 2, and this browser has neither."
    default:
      return `The chess pieces are turned live by three.js on ${renderer}.`
  }
}

export const App = Html.component({
  name: "App",
  // The part of the address after the #: empty for the home page, `work`
  // for the list of case studies, `work-azenta` for one of them.
  props: Schema.Struct({ route: Schema.String }),
  model: AppModel,
  message: AppMessage
}).make({
  init: ($) => ({
    route: $.props.route,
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
    StartedBackdrop: ($, { renderer }) => $.evolve({ renderer }),
    ChangedRoute: ($, { route }) => $.evolve({ route, menuOpen: false })
  },
  subscriptions: () => [
    // The address is the one piece of state the browser owns. Follow it.
    Subscription.make(
      "route",
      Stream.callback<typeof AppMessage.Type>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const changed = () => {
              Queue.offerUnsafe(queue, AppMessage.ChangedRoute({ route: location.hash.slice(1) }))
            }
            window.addEventListener("hashchange", changed)
            return changed
          }),
          (changed) => Effect.sync(() => window.removeEventListener("hashchange", changed))
        )
      )
    )
  ],
  head: ({ model }) => [
    Head.title(
      model.panel === 0
        ? "Lathe, a software studio in Rotterdam"
        : `${sections.find((section) => section.panel === model.panel)?.name ?? "Contact"} at Lathe`
    )
  ],
  view: (h, model) => {
    // The case studies are pages of their own. A different element from the
    // home page's root, so nothing of one is reused for the other.
    if (model.route.startsWith("work")) {
      return h.section.class("casebook-host").children(
        CaseStudies(h, { props: { route: model.route } })
      )
    }

    // The mark a panel draws before anything else in it appears: the outline
    // of the chess piece that stands on that panel.
    const mark = (piece: number) =>
      h.svg
        .class("piece-mark")
        .attr("data-r", "x")
        .attr("viewBox", "0 0 100 120")
        .attr("aria-hidden", "true")
        .children(h.path.attr("d", outline(piece)))

    // Text that rolls over under the pointer, one letter after the next. Each
    // letter carries a copy of itself just below, and GSAP slides both up.
    const roll = (text: string) =>
      h.span.class("roll").children(
        h.span.class("roll-words").children(text),
        h.span.class("roll-letters").attr("aria-hidden", "true").children(
          ...Array.from(text, (letter) => {
            const shown = letter === " " ? "\u00a0" : letter
            return h.span.class("roll-letter").attr("data-letter", shown).children(shown)
          })
        )
      )

    // A screenshot of a site sits in a browser window, and a screen of an app
    // in a phone. The frames are drawn here, so they stay sharp at any size.
    const browser = (src: string, alt: string, address: string) =>
      h.div.class("browser").children(
        h.div.class("browser-bar").attr("aria-hidden", "true").children(
          h.span.class("browser-dots").children(h.span, h.span, h.span),
          h.span.class("browser-address").children(address)
        ),
        h.img.attr("src", src).attr("alt", alt).attr("draggable", "false")
      )
    const phone = (screen: number, alt: string) =>
      h.div.class("phone").attr("data-screen", String(screen)).children(h.div.class("phone-screen").children(
        h.div.class("phone-status").attr("aria-hidden", "true").children(
          h.span.class("phone-time").children("9:41"),
          h.span.class("phone-island"),
          h.svg.class("phone-icons").attr("viewBox", "0 0 68 14").children(
            h.path.attr("d", "M0 9.5h3.2V13H0zM5 7h3.2v6H5zM10 4.5h3.2V13H10zM15 1.5h3.2V13H15z"),
            h.path.class("is-line").attr("d", "M24.5 5.6a9.6 9.6 0 0 1 13 0M27 8.3a6 6 0 0 1 8 0M29.6 10.9a2.3 2.3 0 0 1 2.8 0"),
            h.path.class("is-shell").attr("d", "M47.5 1.6h14a3.2 3.2 0 0 1 3.2 3.2v4.4a3.2 3.2 0 0 1-3.2 3.2h-14a3.2 3.2 0 0 1-3.2-3.2V4.8a3.2 3.2 0 0 1 3.2-3.2z"),
            h.path.attr("d", "M47.8 3.4h13.4a1.7 1.7 0 0 1 1.7 1.7v3.8a1.7 1.7 0 0 1-1.7 1.7H47.8a1.7 1.7 0 0 1-1.7-1.7V5.1a1.7 1.7 0 0 1 1.7-1.7zM66 5v4a2.2 2.2 0 0 0 0-4z")
          )
        ),
        h.img.attr("src", `img/cases/edesur-${screen}.jpg`).attr("alt", alt).attr("draggable", "false"),
        h.span.class("phone-home").attr("aria-hidden", "true")
      ))

    // Button labels are plain: the stylesheet slides an arrow in beside them.
    const label = (text: string) => h.span.class("label").children(text)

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
              .children(roll(section.name))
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
      h.h1.children(...lines("Make your", "move.")),
      h.p.class("lede").attr("data-r", "fade").children(
        "We design and build custom software for web and mobile, and modernise the systems you already depend on. ",
        h.strong.children("AI meets experience:"),
        " AI accelerates the drafting and the testing, while senior engineers review every change and stand behind what ships."
      ),
      h.div.class("actions").attr("data-r", "fade").children(
        h.button
          .class("button is-solid")
          .attr("type", "button")
          .on("click", AppMessage.ClickedSection({ panel: CONTACT_PANEL }))
          .children(label("Start a project")),
        h.button
          .class("button")
          .attr("type", "button")
          .on("click", AppMessage.ClickedSection({ panel: 2 }))
          .children(label("See the work"))
      )
    )
    )

    const servicesPanel = h.section.class("panel", "panel-services").attr("data-panel", "1").children(
      h.div.class("panel-bg"),
      h.div.class("panel-body").children(
      h.div.class("column").children(
        mark(1),
        h.h2.children(...lines("What we", "take on")),
        h.ul.class("services").children(
          ...services.map((service) =>
            h.li.class("service").children(
              h.span.class("rule").attr("data-r", "rule"),
              h.h3.attr("data-r", "fade").children(roll(service.name)),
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
        h.div.children(
          mark(2),
          h.h2.children(...lines("Case studies")),
          h.a.class("all-cases").attr("href", "#work").attr("data-r", "fade").children(roll("See all four in full"))
        ),
        h.div.class("work-controls").attr("data-r", "fade").children(
          h.p.class("count").attr("aria-live", "polite").children(
            h.span.class("count-now").children(String(model.work + 1)),
            ` of ${work.length}`
          ),
          stepButton("Previous case study", LEFT, AppMessage.ClickedWorkStep({ by: -1 }), model.work === 0),
          stepButton(
            "Next case study",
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
              h.div.class("frame", "plinth").attr("data-slug", project.slug).attr("data-r", "card").children(
                ...(project.slug === "edesur"
                  ? [phone(1, project.alt), phone(4, "")]
                  : [browser(`img/cases/${project.slug}-hero.jpg`, project.alt, project.address)])
              ),
              h.a.class("work-caption").attr("href", `#work-${project.slug}`).attr("data-r", "fade").children(
                h.h3.children(project.name),
                h.span.class("work-state").children(roll("Read the case")),
                h.p.children(project.client)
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
        mark(3),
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
        mark(4),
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
                  .children(roll(principle.name))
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
        mark(5),
        h.h2.children(...lines("Have something", "that has to work?")),
        h.p.class("lede").attr("data-r", "fade").children(
          "Tell us what it is and what it has to do. An engineer will write back soon."
        ),
        h.a.class("button is-solid").attr("href", "mailto:hello@lathe.studio").attr("data-r", "fade").children(
          label("hello@lathe.studio")
        )
      ),
      // A place held for something not built yet: a paid first conversation,
      // drawn as the chat window it will be. Nothing in it works.
      h.aside.class("slot").attr("data-r", "fade").attr("aria-label", "The opening, a chat that is coming soon").children(
        h.div.class("slot-bar").children(
          h.span.class("slot-lamp").attr("aria-hidden", "true"),
          h.h3.children("The opening"),
          h.p.class("slot-tag").children("Coming soon")
        ),
        h.div.class("slot-chat").children(
          h.p.class("slot-answer").children(
            "Tell me what you want built. I can answer questions about how we work, and sketch a direction with you: colours, type and tone."
          ),
          h.p.class("slot-ask").children("A booking app for a dive school. Calm, exact, a little salty."),
          h.div.class("slot-answer").children(
            h.div.class("slot-swatches").attr("aria-hidden", "true").children(
              ...["#0b2a3a", "#1f6f8b", "#9fd3c7", "#f2efe6", "#e07a3f"].map((colour) =>
                h.span.style({ background: colour })
              )
            ),
            h.p.children(h.span.class("slot-type").children("Aa"), "Depth log, in a steady grotesque")
          )
        ),
        h.div.class("slot-input").children(
          h.input
            .attr("type", "text")
            .attr("aria-label", "Your message. The chat is not open yet.")
            .attr("placeholder", "Describe what you want built")
            .disabled(true),
          h.button.attr("type", "button").attr("aria-label", "Send").disabled(true).children(
            h.svg.attr("viewBox", "0 0 24 24").attr("aria-hidden", "true").children(
              h.path.attr("d", "M5 12h13M12 5l7 7-7 7")
            )
          )
        ),
        h.p.class("slot-terms").children(
          "A small fee will open the conversation, and it comes off the price if we build it."
        )
      )
    )
    )

    // The footer follows the stage as an ordinary part of the page.
    const siteFoot = h.footer.class("site-foot").children(
      h.div.class("foot-lead").children(
        h.p.class("foot-pitch").children(
          ...lines("Custom software,", "made to be trusted.")
        ),
        h.button
          .class("button is-solid")
          .attr("type", "button")
          .attr("data-r", "fade")
          .on("click", AppMessage.ClickedSection({ panel: CONTACT_PANEL }))
          .children(label("Start a project"))
      ),
      h.div.class("foot-columns").children(
        h.div.children(
          h.span.class("rule").attr("data-r", "rule"),
          h.h3.attr("data-r", "fade").children("Explore"),
          h.ul.children(
            ...sections.map((section) =>
              h.li.attr("data-r", "fade").children(
                h.button
                  .attr("type", "button")
                  .on("click", AppMessage.ClickedSection({ panel: section.panel }))
                  .children(roll(section.name))
              )
            ),
            h.li.attr("data-r", "fade").children(h.a.attr("href", "#work").children(roll("Case studies")))
          )
        ),
        ...footer.map((column) =>
          h.div.children(
            h.span.class("rule").attr("data-r", "rule"),
            h.h3.attr("data-r", "fade").children(column.heading),
            h.ul.children(
              ...column.lines.map((line) =>
                h.li.attr("data-r", "fade").children(
                  line.href === undefined ? line.text : h.a.attr("href", line.href).children(roll(line.text))
                )
              )
            )
          )
        )
      ),
      h.p.class("wordmark").attr("aria-hidden", "true").children(
        ..."Lathe".split("").map((letter) =>
          h.span.class("line").children(h.span.attr("data-r", "char").children(letter))
        )
      ),
      h.div.class("foot-base").children(
        h.p.attr("data-r", "fade").children("© 2026 Lathe Studio"),
        h.p.attr("role", "status").attr("data-r", "fade").children(rendererLine(model.renderer)),
        h.button
          .attr("type", "button")
          .attr("data-r", "fade")
          .on("click", AppMessage.ClickedSection({ panel: 0 }))
          .children(roll("Back to the top"))
      )
    )

    // The route, as a rail: the six pieces in order, the one in play lit.
    const panelNames = ["Top", ...sections.map((section) => section.name), "Contact"]
    const rail = h.nav.class("rail").attr("aria-label", "Panels, by chess piece").children(
      h.span.class("rail-line").children(h.span.class("rail-fill")),
      ...panelNames.map((name, panel) =>
        h.button
          .class("rail-piece")
          .attr("type", "button")
          .attr("aria-label", name)
          .attr("aria-current", model.panel === panel ? "true" : undefined)
          .on("click", AppMessage.ClickedSection({ panel }))
          .children(
            h.svg.attr("viewBox", "0 0 100 120").attr("aria-hidden", "true").children(
              h.path.attr("d", outline(panel))
            )
          )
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
            .children(roll("Lathe")),
          h.nav.class("top-nav").attr("aria-label", "Sections").children(
            sectionLinks("top-links")
          ),
          h.button
            .class("button is-small top-cta")
            .attr("type", "button")
            .on("click", AppMessage.ClickedSection({ panel: CONTACT_PANEL }))
            .children(label("Start a project")),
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
            .children(label("Start a project"))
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
        ),
        siteFoot
      )
  }
})
