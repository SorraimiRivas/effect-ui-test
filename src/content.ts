/**
 * The words and pictures. The studio and its clients are invented, and the
 * pictures are screens drawn for them in design/screens.html.
 */

export const sections = [
  { panel: 1, name: "Services" },
  { panel: 2, name: "Work" },
  { panel: 3, name: "Process" },
  { panel: 4, name: "Studio" }
] as const

export const CONTACT_PANEL = 5

export const services = [
  {
    name: "Custom web software",
    detail: "Dashboards, portals and internal tools, shaped around how your team already works."
  },
  {
    name: "Mobile apps",
    detail: "iOS and Android from one codebase, with offline use and store review handled."
  },
  {
    name: "Redesign",
    detail: "The software you already have, rebuilt screen by screen without stopping the business that runs on it."
  },
  {
    name: "Rescue and audits",
    detail: "A stalled or AI-generated build, read line by line by an engineer, with a written plan inside ten working days."
  }
] as const

/**
 * Case studies: real projects. A project that is live carries the address of
 * the real site, and its card links there.
 */
export const work: ReadonlyArray<{
  readonly image: string
  readonly alt: string
  readonly name: string
  readonly client: string
  readonly live?: string
}> = [
  {
    image: "img/case-azenta.jpg",
    alt: "Azenta's landing page: a dark green hero that reads Vende, cuadra y cobra. Sin libreta.",
    name: "Azenta",
    client: "Point of sale, stock and store credit for Dominican shops",
    live: "https://www.azentapp.com/"
  },
  {
    image: "img/case-kasara.jpg",
    alt: "Kasara Cargo's home page: a container ship at sea under the line Logística inteligente, entrega confiable.",
    name: "Kasara Cargo",
    client: "A new site for a customs and freight agent in Santo Domingo",
    live: "https://kasarard.com.do/"
  },
  {
    image: "img/case-fungi.jpg",
    alt: "Fungi's landing page: AI-augmented QA excellence, above a code editor and a test runner",
    name: "Fungi",
    client: "Senior QA engineers working alongside AI, sold as a service",
    live: "https://fungitech.com.do/"
  },
  {
    image: "img/case-edesur.jpg",
    alt: "Two screens of the Edesur Móvil redesign: the bill on the home screen, and a claim being tracked in dark mode",
    name: "Edesur Móvil",
    client: "An audit of a power utility's app, and a proposal to rebuild it"
  }
]

export const steps = [
  {
    when: "Week 0",
    name: "Scope",
    detail: "Two days in a room. We leave with a fixed first release and a price for it."
  },
  {
    when: "Weeks 1 to 2",
    name: "Prototype",
    detail: "Models draft the first version in days. Five real users try the riskiest screen."
  },
  {
    when: "Weeks 3 to 10",
    name: "Build",
    detail: "A release every Friday. Models write and test beside us, and an engineer reads every line."
  },
  {
    when: "After launch",
    name: "Run",
    detail: "We stay on call for ninety days, then hand over the keys and the runbook."
  }
] as const

/**
 * What the studio stands for. Each principle has a card that shows it in the
 * work itself, and the two are read together.
 */
export const principles = [
  {
    name: "Secure by default",
    detail: "Access is checked, logged and encrypted from the first commit. It is never a phase at the end.",
    image: "img/studio-editor.jpg",
    alt: "Code that checks permission, writes an audit entry and decrypts a record"
  },
  {
    name: "Proven before it ships",
    detail: "Every release passes the full test suite on the way out. If a check fails, nothing goes live.",
    image: "img/studio-tests.jpg",
    alt: "A terminal showing every test passing, then a build and a deploy"
  },
  {
    name: "Seen by a second engineer",
    detail: "Whether a person or a model wrote it, no change goes live until an engineer has read it, questioned it and signed it.",
    image: "img/studio-review.jpg",
    alt: "An approved pull request with its diff and a review comment"
  },
  {
    name: "Yours to keep",
    detail: "The code, the accounts and the keys are in your name. When we finish, our own access is removed.",
    image: "img/studio-handover.jpg",
    alt: "A handover checklist: repository transferred, secrets rotated, studio access removed"
  }
] as const

export const footer = [
  { heading: "Visit", lines: ["Keilestraat 9", "3029 BP Rotterdam"] },
  { heading: "Write", lines: ["hello@lathe.studio", "+31 10 555 0142"] },
  { heading: "Elsewhere", lines: ["GitHub", "LinkedIn", "Read.cv"] }
] as const
