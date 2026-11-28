/**
 * The case-study pages: a list of all four, and a page for each. They are an
 * ordinary scrolling page, not the pinned stage of the home page, and each
 * case study arrives in its own way (see `motion/caseMotion.ts`).
 */
import { Component, Mount, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Schema } from "effect"
import { cases } from "./content.ts"
import { outline } from "./motion/pieces.ts"

export const RunCaseMotion = Mount.make(
  "RunCaseMotion",
  { args: { route: Schema.String } },
  (root: HTMLElement) =>
    Effect.gen(function*() {
      yield* Effect.acquireRelease(
        Effect.promise(() =>
          import("./motion/caseMotion.ts").then((module) => module.caseMotion(root))
        ),
        (stop) => Effect.sync(stop)
      )
      // The motion runs for as long as the page is on screen.
      yield* Effect.never
      return Component.noop
    })
)

const CaseMessage = UiSchema.TaggedEnum({ Stayed: {} })

export const CaseStudies = Html.component({
  name: "CaseStudies",
  /** `work` for the list, or `work-` and a case study's slug. */
  props: Schema.Struct({ route: Schema.String }),
  model: Schema.Struct({}),
  message: CaseMessage
}).make({
  init: () => ({}),
  update: { Stayed: () => ({}) },
  view: (h) => {
    const route = h.props.route
    const study = cases.find((entry) => `work-${entry.slug}` === route)

    const lines = (...text: ReadonlyArray<string>) =>
      text.map((line) =>
        h.span.class("line").children(h.span.attr("data-c", "line").children(line))
      )

    // A project that is live carries a gold piece: it is in play.
    const inPlay = (live: string) =>
      h.a
        .class("in-play")
        .attr("href", live)
        .attr("target", "_blank")
        .attr("rel", "noopener")
        .children(
          h.svg.class("gold-piece").attr("viewBox", "0 0 100 120").attr("aria-hidden", "true").children(
            h.path.attr("d", outline(0))
          ),
          h.span.children(
            h.strong.children("In play"),
            h.span.children(live.replace(/^https?:\/\//, "").replace(/\/$/, ""))
          )
        )

    const top = h.header.class("case-top").children(
      h.a.class("brand").attr("href", "#top").children("Lathe"),
      h.nav.attr("aria-label", "Case studies").children(
        study === undefined
          ? h.a.attr("href", "#top").children("Back to the studio")
          : h.a.attr("href", "#work").children("All case studies")
      )
    )

    if (study === undefined) {
      return h.main
        .class("casebook")
        .attr("data-view", "list")
        .onMount(RunCaseMotion({ route }))
        .children(
          top,
          h.section.class("case-intro").children(
            h.h1.children(...lines("Case", "studies")),
            h.p.class("lede").attr("data-c", "fade").children(
              "Four projects, and for each one the reasons its design does its job."
            )
          ),
          h.ol.class("case-list").children(
            ...cases.map((entry) =>
              h.li.class("case-row").children(
                h.a.class("case-row-link").attr("href", `#work-${entry.slug}`).children(
                  h.div.class("case-row-words").children(
                    h.h2.children(entry.name),
                    h.p.children(entry.summary)
                  ),
                  h.div.class("case-row-shot").children(
                    h.img
                      .attr("src", `img/cases/${entry.slug === "edesur" ? "../case-edesur" : `${entry.slug}-hero`}.jpg`)
                      .attr("alt", entry.alt)
                  )
                ),
                entry.live === undefined ? null : inPlay(entry.live)
              )
            )
          )
        )
    }

    const next = cases[(cases.indexOf(study) + 1) % cases.length]!
    return h.main
      .class("casebook")
      .attr("data-view", "case")
      .attr("data-style", study.style)
      .onMount(RunCaseMotion({ route }))
      .children(
        top,
        h.section.class("case-hero").children(
          h.h1.children(...lines(...study.name.split(" "))),
          h.p.class("lede").attr("data-c", "fade").children(study.summary),
          study.live === undefined ? null : inPlay(study.live),
          h.dl.class("case-facts").children(
            ...study.facts.map(([label, value]) =>
              h.div.attr("data-c", "fade").children(h.dt.children(label), h.dd.children(value))
            )
          )
        ),
        study.style === "phones"
          ? h.div.class("case-phones").attr("aria-hidden", "true").children(
            ...[1, 2, 3, 4, 5].map((n) =>
              h.img.attr("src", `img/cases/edesur-${n}.jpg`).attr("alt", "")
            )
          )
          : h.figure.class("case-cover").children(
            h.img.attr("src", `img/cases/${study.slug}-hero.jpg`).attr("alt", study.alt)
          ),
        h.section.class("case-points").children(
          h.span.class("case-line").attr("aria-hidden", "true").children(h.span),
          h.h2.class("case-points-title").children("Why it works"),
          ...study.points.map((point) =>
            h.article.class("case-point").children(
              h.div.class("case-point-words").children(
                h.h3.children(point.title),
                h.p.children(point.text)
              ),
              h.figure.children(h.img.attr("src", point.image).attr("alt", point.alt))
            )
          )
        ),
        h.a.class("case-next").attr("href", `#work-${next.slug}`).children(
          h.span.children("Next"),
          h.strong.children(next.name)
        )
      )
  }
})
