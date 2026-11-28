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

export const work = [
  {
    image: "img/work-ledger.jpg",
    alt: "Ledger's overview screen: settled volume, a latency histogram and recent payments",
    name: "Ledger",
    client: "Payments analytics for Norrvik Bank",
    year: "2026"
  },
  {
    image: "img/work-tide.jpg",
    alt: "Tide's forecast screen: wave height, a tide curve and a small craft warning",
    name: "Tide",
    client: "Marine forecasts for Kustwacht crews",
    year: "2025"
  },
  {
    image: "img/work-fieldbook.jpg",
    alt: "Fieldbook's parcel map with a sowing and harvest timeline",
    name: "Fieldbook",
    client: "Crop planning for Aardig Farms",
    year: "2025"
  },
  {
    image: "img/work-relay.jpg",
    alt: "Relay's route map with a list of late and on-time trucks",
    name: "Relay",
    client: "Dispatch engine for Vlot Logistics",
    year: "2024"
  },
  {
    image: "img/work-harbor.jpg",
    alt: "Harbor's weekly berth schedule",
    name: "Harbor",
    client: "Berth booking for Port of Maas",
    year: "2024"
  },
  {
    image: "img/work-nocturne.jpg",
    alt: "Nocturne's month of night shifts, with one shift still open",
    name: "Nocturne",
    client: "Night-shift rostering for Sint Lucas",
    year: "2023"
  }
] as const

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
