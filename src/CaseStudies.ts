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
                  h.div.class("case-row-shot", "plinth").attr("data-slug", entry.slug).children(
                    ...(entry.slug === "edesur"
                      ? [phone(1, entry.alt), phone(4, ""), phone(2, "")]
                      : [browser(`img/cases/${entry.slug}-hero.jpg`, entry.alt, entry.address)])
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
            ...[1, 2, 3, 4, 5].map((n) => phone(n, ""))
          )
          : h.figure.class("case-cover", "plinth").attr("data-slug", study.slug).children(
            browser(`img/cases/${study.slug}-hero.jpg`, study.alt, study.address),
            // Fungi ships in light and in dark, so its cover shows both.
            study.slug === "fungi" ? browser("img/cases/fungi-dark.jpg", "The same page in dark mode", study.address) : null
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
              study.style === "phones"
                ? h.figure.children(phone(Number(point.image.match(/(\d)\.jpg$/)?.[1] ?? 1), point.alt))
                : h.figure.children(h.img.attr("src", point.image).attr("alt", point.alt))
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
