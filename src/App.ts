/**
 * The page: which system is on show, its numbers, and the controls that
 * change them. Every change is a Message, `update` is the only place the
 * Model changes, and the scene gets the result as props.
 */
import { Head, UiSchema } from "@effect/ui"
import { Html, HtmlSubscription } from "@effect/ui/html"
import { Schema } from "effect"
import {
  initialValues,
  pointChoices,
  Points,
  type Settings,
  type Specimen,
  SpecimenId,
  specimenOf,
  specimens,
  Speed,
  speedChoices
} from "./specimens.ts"
import { Stage } from "./Stage.ts"

export const AppModel = Schema.Struct({
  specimen: SpecimenId,
  values: Schema.Array(Schema.Number),
  points: Points,
  speed: Speed,
  running: Schema.Boolean,
  generation: Schema.Number
})
export type AppModel = typeof AppModel.Type

export const AppMessage = UiSchema.TaggedEnum({
  ChoseSpecimen: { specimen: SpecimenId },
  ChangedParameter: { index: Schema.Number, value: Schema.Number },
  ClickedRestoreParameters: {},
  ChosePoints: { points: Points },
  ChoseSpeed: { speed: Speed },
  ClickedTogglePlay: {},
  ClickedStartOver: {}
})

const settingsOf = (model: AppModel, reducedMotion: boolean): Settings => ({
  ...model,
  reducedMotion
})

const pointLabels: Record<Points, string> = {
  65536: "65k",
  262144: "262k",
  1048576: "1M"
}

const speedLabels: Record<Speed, string> = {
  0.5: "Half",
  1: "Normal",
  2: "Double"
}

const decimals = (step: number) => step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3

export const App = Html.component({
  name: "App",
  // Someone who asks for less motion gets a still plate and a Play button.
  props: Schema.Struct({ reducedMotion: Schema.Boolean }),
  model: AppModel,
  message: AppMessage
}).make({
  init: ($) => ({
    specimen: "lorenz" as const,
    values: initialValues("lorenz"),
    points: 262144 as const,
    speed: 1 as const,
    running: !$.props.reducedMotion,
    generation: 0
  }),
  update: {
    ChoseSpecimen: ($, { specimen }) =>
      specimen === $.model.specimen
        ? $.evolve({})
        : $.evolve({ specimen, values: initialValues(specimen) }),
    ChangedParameter: ($, { index, value }) =>
      $.evolve({
        values: (values) => values.map((old, i) => (i === index ? value : old))
      }),
    ClickedRestoreParameters: ($) =>
      $.evolve({ values: initialValues($.model.specimen) }),
    ChosePoints: ($, { points }) => $.evolve({ points }),
    ChoseSpeed: ($, { speed }) => $.evolve({ speed }),
    ClickedTogglePlay: ($) => $.evolve({ running: (running) => !running }),
    ClickedStartOver: ($) =>
      $.evolve({ generation: (generation) => generation + 1 })
  },
  subscriptions: () => [
    HtmlSubscription.shortcuts(
      specimens.map((specimen, index) => ({
        key: String(index + 1),
        message: AppMessage.ChoseSpecimen({ specimen: specimen.id })
      }))
    )
  ],
  head: ({ model }) => [
    Head.title(`${specimenOf(model.specimen).name} attractor, drawn live`)
  ],
  view: (h, model) => {
    const specimen = specimenOf(model.specimen)
    const changed = specimen.parameters.some((parameter, index) =>
      model.values[index] !== parameter.initial
    )

    const index = h.nav.class("index").attr("aria-label", "Attractors").children(
      h.ul.children(
        ...specimens.map((entry) =>
          h.li.children(
            h.button
              .attr("type", "button")
              .attr("aria-current", entry.id === model.specimen ? "true" : undefined)
              .on("click", AppMessage.ChoseSpecimen({ specimen: entry.id }))
              .children(entry.name)
          )
        )
      )
    )

    const parameter = (
      { max, min, name, step, symbol }: Specimen["parameters"][number],
      i: number
    ) => {
      const value = model.values[i] ?? min
      return h.label.class("parameter").children(
        h.span.class("parameter-symbol").attr("aria-hidden", "true").children(
          symbol
        ),
        h.input
          .attr("type", "range")
          .attr("aria-label", `${name}, a parameter of the ${specimen.name} system`)
          .attr("min", String(min))
          .attr("max", String(max))
          .attr("step", String(step))
          .value(String(value))
          .on("input", ({ value }) =>
            AppMessage.ChangedParameter({ index: i, value: Number(value) })),
        h.output.class("parameter-value").children(value.toFixed(decimals(step)))
      )
    }

    const choice = <A extends number>(
      legend: string,
      name: string,
      choices: ReadonlyArray<A>,
      selected: A,
      label: (choice: A) => string,
      message: (choice: A) => typeof AppMessage.Type
    ) =>
      h.fieldset.class("choice").children(
        h.legend.children(legend),
        h.div.class("choice-options").children(
          ...choices.map((value) =>
            h.label.children(
              h.input
                .attr("type", "radio")
                .attr("name", name)
                .checked(value === selected)
                .on("change", message(value)),
              h.span.children(label(value))
            )
          )
        )
      )

    return h.div.class("plate").children(
      Stage(h, { props: settingsOf(model, h.props.reducedMotion) }),
      h.header.class("masthead").children(
        h.p.class("masthead-title").children("Strange attractors"),
        index
      ),
      h.main.class("caption").children(
        h.h1.children(specimen.name),
        h.p.class("caption-credit").children(specimen.credit),
        h.div
          .class("equations")
          .attr("role", "math")
          .attr("aria-label", specimen.equations.join("; "))
          .children(...specimen.equations.map((line) => h.div.children(line))),
        h.p.class("caption-note").children(specimen.note)
      ),
      h.form.class("controls").attr("aria-label", "Controls").children(
        h.div.class("parameters").children(
          ...specimen.parameters.map(parameter)
        ),
        choice(
          "Points",
          "points",
          pointChoices,
          model.points,
          (points) => pointLabels[points],
          (points) => AppMessage.ChosePoints({ points })
        ),
        choice(
          "Speed",
          "speed",
          speedChoices,
          model.speed,
          (speed) => speedLabels[speed],
          (speed) => AppMessage.ChoseSpeed({ speed })
        ),
        h.div.class("actions").children(
          h.button
            .attr("type", "button")
            .on("click", AppMessage.ClickedTogglePlay())
            .children(model.running ? "Pause" : "Play"),
          h.button
            .attr("type", "button")
            .on("click", AppMessage.ClickedStartOver())
            .children("Start over"),
          h.button
            .attr("type", "button")
            .disabled(!changed)
            .on("click", AppMessage.ClickedRestoreParameters())
            .children("Restore values")
        ),
        h.p.class("hint").children(
          "Drag the shape to turn it and scroll to zoom. Keys 1 to 5 change the attractor."
        )
      )
    )
  }
})
