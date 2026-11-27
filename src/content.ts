/** The words and pictures. The studio and its clients are invented. */

export const sections = [
  { panel: 1, name: "Services" },
  { panel: 2, name: "Work" },
  { panel: 3, name: "Process" },
  { panel: 4, name: "Studio" }
] as const

export const CONTACT_PANEL = 5

export const services = [
  {
    name: "Product engineering",
    detail: "Web and mobile apps, from the first commit to the release nobody notices because nothing broke."
  },
  {
    name: "Platform and infrastructure",
    detail: "APIs, data pipelines and the deploy path. Built so your own team can run it without us."
  },
  {
    name: "Design systems",
    detail: "One set of components, in code and in Figma, that both sides actually use."
  },
  {
    name: "Rescue and audits",
    detail: "A stalled build or a slow app, read line by line, with a written plan inside ten working days."
  }
] as const

export const work = [
  {
    image: "img/work-ledger.jpg",
    alt: "A dark analytics dashboard with latency histograms",
    name: "Ledger",
    client: "Payments analytics for Norrvik Bank",
    year: "2026"
  },
  {
    image: "img/work-tide.jpg",
    alt: "A hand holding a phone showing a weather app",
    name: "Tide",
    client: "Marine forecasts for Kustwacht crews",
    year: "2025"
  },
  {
    image: "img/work-fieldbook.jpg",
    alt: "A laptop showing a sales dashboard",
    name: "Fieldbook",
    client: "Crop planning for Aardig Farms",
    year: "2025"
  },
  {
    image: "img/work-relay.jpg",
    alt: "A laptop in the dark showing source code",
    name: "Relay",
    client: "Dispatch engine for Vlot Logistics",
    year: "2024"
  },
  {
    image: "img/work-harbor.jpg",
    alt: "A phone home screen, close up",
    name: "Harbor",
    client: "Berth booking for Port of Maas",
    year: "2024"
  },
  {
    image: "img/work-nocturne.jpg",
    alt: "A half-open laptop glowing in a dark room",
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
    detail: "The riskiest screen, working end to end, in front of five real users."
  },
  {
    when: "Weeks 3 to 10",
    name: "Build",
    detail: "A release every Friday. You see the same board and the same repository we do."
  },
  {
    when: "After launch",
    name: "Run",
    detail: "We stay on call for ninety days, then hand over the keys and the runbook."
  }
] as const

export const deck = [
  { image: "img/studio-table.jpg", alt: "Four people working on laptops at a wooden table" },
  { image: "img/studio-review.jpg", alt: "A design review in a brick-walled room" },
  { image: "img/studio-sketch.jpg", alt: "A hand sketching wireframes on paper" },
  { image: "img/studio-desk.jpg", alt: "A laptop and a white chair at a dark wooden desk" }
] as const

export const facts = [
  { figure: "12", label: "people, all of whom ship" },
  { figure: "41", label: "products released since 2017" },
  { figure: "9 in 10", label: "clients come back for a second build" }
] as const

export const footer = [
  { heading: "Visit", lines: ["Keilestraat 9", "3029 BP Rotterdam"] },
  { heading: "Write", lines: ["hello@lathe.studio", "+31 10 555 0142"] },
  { heading: "Elsewhere", lines: ["GitHub", "LinkedIn", "Read.cv"] }
] as const
