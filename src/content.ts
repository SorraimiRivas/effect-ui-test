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
 * Case studies: real projects. Each has a page of its own, with three reasons
 * the design works. `live` is the address of a project that is running in the
 * world; only those carry the gold piece.
 */
export interface CaseStudy {
  readonly slug: string
  readonly name: string
  readonly summary: string
  readonly alt: string
  /** How this page moves: each case study has its own way of arriving. */
  readonly style: "receipt" | "route" | "terminal" | "phones"
  /** What the browser frame around its screenshots says in the address bar. */
  readonly address: string
  readonly facts: ReadonlyArray<readonly [label: string, value: string]>
  readonly points: ReadonlyArray<{
    readonly title: string
    readonly text: string
    readonly image: string
    readonly alt: string
  }>
  readonly live?: string
}

export const cases: ReadonlyArray<CaseStudy> = [
  {
    slug: "azenta",
    address: "azenta",
    name: "Azenta",
    summary: "Point of sale, stock and store credit for Dominican shops",
    alt: "Azenta's landing page: a dark green hero that reads Vende, cuadra y cobra. Sin libreta.",
    style: "receipt",
    facts: [
      ["Sector", "Neighbourhood retail, Dominican Republic"],
      ["Platform", "Web app and landing site"],
      ["Scope", "Product, brand and landing design"]
    ],
    points: [
      {
        title: "It speaks from behind the counter",
        text: "The headline names the thing it replaces: the notebook. Sell, balance the till, collect what you are owed. Store credit, the fiao every colmado runs on, is a first-class feature and not an afterthought.",
        image: "img/cases/azenta-1.jpg",
        alt: "Azenta sections showing the till balance and who owes what, each drawn as a receipt"
      },
      {
        title: "The receipt is the design system",
        text: "Every idea on the page arrives on the same slip of paper: one width, a figure at the top, a perforated stub that states the outcome. A shop owner already knows how to read it.",
        image: "img/cases/azenta-2.jpg",
        alt: "The electronic invoicing section, with a receipt showing a fiscal voucher being accepted"
      },
      {
        title: "The hard part is said plainly",
        text: "Electronic invoicing is the reason many shops must change this year, so it gets its own band and its own receipt. Prices are three plans with no small print, and the main button opens WhatsApp, because that is where these owners already do business.",
        image: "img/cases/azenta-3.jpg",
        alt: "Azenta's three pricing plans"
      }
    ]
  },
  {
    slug: "kasara",
    address: "kasara cargo",
    name: "Kasara Cargo",
    summary: "A new site for a customs and freight agent in Santo Domingo",
    alt: "Kasara Cargo's home page: a container ship at sea under the line Logística inteligente, entrega confiable.",
    style: "route",
    facts: [
      ["Sector", "Freight forwarding and customs"],
      ["Platform", "Marketing site, four pages"],
      ["Scope", "Redesign, written in Spanish"]
    ],
    points: [
      {
        title: "One promise, then the proof",
        text: "The hero makes a single claim over a single photograph. Directly under it sits what an importer checks first: a licensed customs agent, a direct line to the customs authority, a partner network at both ends.",
        image: "img/cases/kasara-1.jpg",
        alt: "Kasara's list of five services beside a photograph of a container terminal"
      },
      {
        title: "The page is the route",
        text: "Cargo moves in four stages, so the page does too. A line fills as you scroll and each stage lights when the line reaches it. The structure of the service is the structure of the reading.",
        image: "img/cases/kasara-2.jpg",
        alt: "Four numbered delivery stages and the industries Kasara serves"
      },
      {
        title: "People, and one easy question",
        text: "You see who will handle your shipment before you are asked for anything. The quote form then needs only a name and one way to reach you. Everything else is optional, and WhatsApp is never more than a tap away.",
        image: "img/cases/kasara-3.jpg",
        alt: "Portraits of three members of the Kasara team"
      }
    ]
  },
  {
    slug: "fungi",
    address: "fungitech.com.do",
    name: "Fungi",
    summary: "Senior QA engineers working alongside AI, sold as a service",
    alt: "Fungi's site: Your software, error-free. Quality from the ground up.",
    style: "terminal",
    facts: [
      ["Sector", "Software quality assurance"],
      ["Platform", "Marketing site"],
      ["Scope", "Build and launch"]
    ],
    live: "https://fungitech.com.do/",
    points: [
      {
        title: "Proof sits under the promise",
        text: "The headline makes one claim: software without errors. Directly beneath it are the figures that back it: the tools the team works in, the projects it has delivered and how clients rated the work. A buyer reads the promise and the evidence in one glance.",
        image: "img/cases/fungi-1.jpg",
        alt: "A row of cards under the headline: twelve tools, a hundred projects and a 4.8 rating"
      },
      {
        title: "Two voices, one sentence",
        text: "People speak in a rounded sans. The machine speaks in a monospace, in green. The headline uses both, so the idea of engineers and automation working together is set in the type itself. It holds in light and in dark.",
        image: "img/cases/fungi-2.jpg",
        alt: "The headline in dark mode, with the words error-free set in a green monospace"
      },
      {
        title: "It says who stays in charge",
        text: "One section is headed Speed without handing off the steering wheel. Two columns set what people stay accountable for beside what assistants move forward. For a company that sells automated testing, saying that plainly is the argument for trusting it.",
        image: "img/cases/fungi-3.jpg",
        alt: "Two columns: what people stay accountable for, and what assistants move forward"
      }
    ]
  },
  {
    slug: "edesur",
    address: "edesur móvil",
    name: "Edesur Móvil",
    summary: "An audit of a power utility's app, and a design to rebuild it",
    alt: "Two screens of the Edesur Móvil redesign: the bill on the home screen, and a claim being tracked in dark mode",
    style: "phones",
    facts: [
      ["Sector", "Electric utility"],
      ["Platform", "iOS and Android app"],
      ["Scope", "Audit, design system, five rounds of screens"]
    ],
    points: [
      {
        title: "The bill comes first",
        text: "People open a utility app to answer one question: how much, and by when. The home screen is that answer. The amount, a line that shows how many days are left, and one button to pay it.",
        image: "img/cases/edesur-1.jpg",
        alt: "The home screen: November's bill, a due-date line and a Pay button"
      },
      {
        title: "Every tab has one job",
        text: "Earlier rounds kept every service on the home screen. The fifth moved them out: paying lives in Pagos, looking things up lives in Consultas. The home screen keeps only what is urgent.",
        image: "img/cases/edesur-2.jpg",
        alt: "The Pagos tab, listing ways to pay"
      },
      {
        title: "A claim you can follow",
        text: "A complaint is shown as a line with three steps and the one you are on. If you would rather talk, WhatsApp opens with your contract and case number already attached. It was designed in dark mode from the start, not added later.",
        image: "img/cases/edesur-4.jpg",
        alt: "A claim being tracked through three steps, in dark mode"
      }
    ]
  }
]

/** The home page's carousel shows the same projects. */
export const work = cases.map((study) => ({
  address: study.address,
  alt: study.alt,
  name: study.name,
  client: study.summary,
  slug: study.slug
}))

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

export const footer: ReadonlyArray<{
  readonly heading: string
  readonly lines: ReadonlyArray<{ readonly text: string; readonly href?: string }>
}> = [
  {
    heading: "Write",
    lines: [
      { text: "hello@lathe.studio", href: "mailto:hello@lathe.studio" },
      { text: "+31 10 555 0142", href: "tel:+31105550142" }
    ]
  },
  { heading: "Elsewhere", lines: [{ text: "GitHub" }, { text: "LinkedIn" }, { text: "Read.cv" }] },
  { heading: "Legal", lines: [{ text: "Privacy policy" }, { text: "Terms of service" }] }
]
