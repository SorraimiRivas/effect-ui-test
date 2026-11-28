/**
 * Every animation on the page, in GSAP.
 *
 * The page follows one drawn route: a circle is a transition, a cross is a
 * section revealing itself, and the lines between are the part travelling.
 *
 *   intro ── ◯ ── ✕        the hero irises into Services
 *   ✕ ── ◯ ── ✕            Work wipes in, then irises into Process
 *   ✕ ── ◯ ──              Studio wipes in, then irises into Contact
 *
 * On a wide screen the six panels are stacked in one sticky stage and a single
 * scrubbed timeline plays that route. On a phone, or for someone who asked for
 * less motion, the panels are an ordinary page and each reveals as it arrives.
 */
import { gsap } from "gsap"
import { Draggable } from "gsap/Draggable"
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin"
import { InertiaPlugin } from "gsap/InertiaPlugin"
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin"
import { ScrollToPlugin } from "gsap/ScrollToPlugin"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { crossing, paintPanel } from "./crossing.ts"
import { rig } from "./rig.ts"

gsap.registerPlugin(
  ScrollTrigger,
  ScrollToPlugin,
  Draggable,
  InertiaPlugin,
  DrawSVGPlugin,
  ScrambleTextPlugin
)

/** What the interface asks of the motion. It comes from the Model. */
export interface Direction {
  readonly menuOpen: boolean
  readonly work: number
  readonly deck: number
  /** `count` goes up each time a link asks to travel to `panel`. */
  readonly travel: { readonly panel: number; readonly count: number }
}

/** What the motion tells the interface. */
export type StageEvent =
  | { readonly _tag: "EnteredPanel"; readonly panel: number }
  | { readonly _tag: "SettledWork"; readonly index: number }

export interface Choreography {
  readonly direct: (direction: Direction) => void
  readonly dispose: () => void
}

export const STAGED =
  "(min-width: 60rem) and (min-height: 38rem) and (prefers-reduced-motion: no-preference)"

type Transition = "iris" | "wipe"
const route: ReadonlyArray<Transition> = ["iris", "wipe", "iris", "wipe", "iris"]

/** Where the part rests on each panel. */
const poses = [
  { x: 0.5, y: -0.04, scale: 1.12, endOn: 0 },
  { x: -0.52, y: -0.02, scale: 1.05, endOn: 0 },
  { x: 0.2, y: 0.7, scale: 0.4, endOn: 0 },
  { x: -0.54, y: 0.14, scale: 0.95, endOn: 0 },
  { x: -0.03, y: 0.42, scale: 0.7, endOn: 0 },
  { x: 0.24, y: 0.4, scale: 0.6, endOn: 0 }
] as const

const WORK_PANEL = 2
const HOLD = 0.55
const CROSSING = 1
// A wipe carries the part the whole width of the screen, so it gets more scroll.
const WIPE = 2.1

export const choreograph = (
  root: HTMLElement,
  emit: (event: StageEvent) => void
): Choreography => {
  const all = <E extends Element = HTMLElement>(selector: string, within: Element = root) =>
    Array.from(within.querySelectorAll<E>(selector))

  const panels = all(".panel")
  const bodies = panels.map((panel) => panel.querySelector<HTMLElement>(".panel-body")!)
  const grounds = panels.map((panel) => panel.querySelector<HTMLElement>(".panel-bg")!)

  let direction: Direction | undefined
  let travelTo: (panel: number) => void = () => {}
  let panelNow = -1
  const enter = (panel: number) => {
    if (panel === panelNow) return
    panelNow = panel
    emit({ _tag: "EnteredPanel", panel })
  }

  // --- how a panel reveals itself, starting from its cross --------------------

  const revealOf = (body: HTMLElement) => {
    const timeline = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } })
    const marks = all<SVGElement>("[data-r=x]", body)
    if (marks.length > 0) {
      timeline
        .set(marks, { autoAlpha: 1 }, 0)
        .fromTo(
          all<SVGPathElement>("[data-r=x] path", body),
          { drawSVG: "0%" },
          { drawSVG: "100%", duration: 1.1, ease: "power2.inOut" },
          0
        )
    }
    const lines = all("[data-r=line]", body)
    if (lines.length > 0) {
      timeline.fromTo(
        lines,
        { yPercent: 118, autoAlpha: 1 },
        { yPercent: 0, duration: 1.15, stagger: 0.09 },
        0.12
      )
    }
    const rules = all("[data-r=rule]", body)
    if (rules.length > 0) {
      timeline.fromTo(
        rules,
        { scaleX: 0, autoAlpha: 1, transformOrigin: "0% 50%" },
        { scaleX: 1, duration: 1.2, stagger: 0.07 },
        0.2
      )
    }
    const cards = all("[data-r=card]", body)
    if (cards.length > 0) {
      timeline
        .fromTo(
          cards,
          { clipPath: "inset(100% 0% 0% 0%)", autoAlpha: 1 },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 1.2, stagger: 0.08 },
          0.2
        )
        .fromTo(
          all("[data-r=card] img", body),
          { scale: 1.4 },
          { scale: 1.04, duration: 1.6, stagger: 0.08 },
          0.2
        )
    }
    const fades = all("[data-r=fade]", body)
    if (fades.length > 0) {
      timeline.fromTo(
        fades,
        { autoAlpha: 0, y: 26 },
        { autoAlpha: 1, y: 0, duration: 1, stagger: 0.06, ease: "power3.out" },
        0.3
      )
    }
    const letters = all("[data-r=char]", body)
    if (letters.length > 0) {
      timeline
        .fromTo(
          letters,
          { yPercent: 112, autoAlpha: 1 },
          { yPercent: 0, duration: 1.3, stagger: 0.06 },
          0.15
        )
        // The typeface has a width axis. The wordmark is drawn out, like stock.
        .fromTo(
          letters[0]!.parentElement,
          { fontVariationSettings: "'wdth' 62, 'wght' 500" },
          { fontVariationSettings: "'wdth' 125, 'wght' 700", duration: 1.8, ease: "power4.out" },
          0.15
        )
    }
    return timeline
  }

  // --- the work carousel: drag, throw, snap -----------------------------------

  const viewport = root.querySelector<HTMLElement>(".work-viewport")!
  const track = root.querySelector<HTMLElement>(".work-track")!
  const workCards = all(".work-card", track)
  const workImages = workCards.map((card) => card.querySelector("img")!)
  let stops: Array<number> = []
  let workIndex = 0
  let lastX = 0
  const lean = gsap.quickTo(track, "skewX", { duration: 0.5, ease: "power3.out" })

  const measure = () => {
    // The room the cards have is the viewport without its side padding. Counting
    // the padding as room left the last card cut off at the right.
    const style = getComputedStyle(viewport)
    const room = viewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const overflow = Math.max(0, track.scrollWidth - room)
    // Each card's own offset along the track, wherever the track itself sits.
    const first = workCards[0]?.offsetLeft ?? 0
    stops = workCards.map((card) => -Math.min(card.offsetLeft - first, overflow))
    return { minX: -overflow, maxX: 0 }
  }
  const nearest = (x: number) =>
    stops.reduce((best, stop, index) =>
      Math.abs(stop - x) < Math.abs(stops[best]! - x) ? index : best, 0)

  // Each photo slides inside its frame, against the direction of travel.
  const parallax = () => {
    const middle = viewport.getBoundingClientRect().left + viewport.clientWidth / 2
    workCards.forEach((card, index) => {
      const box = card.getBoundingClientRect()
      const offset = (box.left + box.width / 2 - middle) / viewport.clientWidth
      // A small slide: these are screenshots, and their edges carry words.
      gsap.set(workImages[index]!, { xPercent: gsap.utils.clamp(-1.8, 1.8, offset * -1.8) })
    })
  }
  const dragging = () => {
    const x = gsap.getProperty(track, "x") as number
    lean(gsap.utils.clamp(-5, 5, (x - lastX) * -0.18))
    lastX = x
    parallax()
  }
  const settle = () => {
    lean(0)
    workIndex = nearest(gsap.getProperty(track, "x") as number)
    emit({ _tag: "SettledWork", index: workIndex })
  }

  const draggable = Draggable.create(track, {
    type: "x",
    // With a mouse the Drag label is the cursor, so the arrow is hidden.
    cursor: window.matchMedia("(hover: hover) and (pointer: fine)").matches ? "none" : "grab",
    activeCursor: window.matchMedia("(hover: hover) and (pointer: fine)").matches ? "none" : "grabbing",
    inertia: true,
    bounds: measure(),
    edgeResistance: 0.8,
    dragResistance: 0.05,
    snap: { x: (x) => stops[nearest(x)]! },
    onDrag: dragging,
    onThrowUpdate: dragging,
    onDragEnd() {
      if (!this.isThrowing) settle()
    },
    onThrowComplete: settle
  })[0]!

  const showWork = (index: number) => {
    if (index === workIndex) return
    workIndex = index
    gsap.to(track, {
      x: stops[index]!,
      duration: 1,
      ease: "expo.out",
      overwrite: true,
      onUpdate: dragging,
      onComplete: () => lean(0)
    })
  }

  // A label that follows the pointer over the carousel.
  const cursor = root.querySelector<HTMLElement>(".cursor")!
  const cursorX = gsap.quickTo(cursor, "x", { duration: 0.35, ease: "power3.out" })
  const cursorY = gsap.quickTo(cursor, "y", { duration: 0.35, ease: "power3.out" })
  let cursorShown = false
  const showCursor = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || cursorShown) return
    cursorShown = true
    gsap.set(cursor, { x: event.clientX, y: event.clientY })
    // "auto" replaces only the scale and fade. `true` would also kill the two
    // tweens that make the label follow the pointer, leaving it stuck where it came in.
    gsap.to(cursor, { scale: 1, autoAlpha: 1, duration: 0.4, ease: "back.out(2)", overwrite: "auto" })
  }
  const overCarousel = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return
    // Over a link to a live site the label steps back, so the link can be seen and pressed.
    if ((event.target as Element).closest(".work-caption") !== null) {
      hideCursor()
      return
    }
    // The panel can arrive under a pointer that never moved onto it.
    showCursor(event)
    cursorX(event.clientX)
    cursorY(event.clientY)
  }
  const hideCursor = () => {
    if (!cursorShown) return
    cursorShown = false
    gsap.to(cursor, { scale: 0.3, autoAlpha: 0, duration: 0.25, ease: "power2.in", overwrite: "auto" })
  }
  const pressCursor = () => cursorShown && gsap.to(cursor, { scale: 0.78, duration: 0.2 })
  const releaseCursor = () => cursorShown && gsap.to(cursor, { scale: 1, duration: 0.3 })
  gsap.set(cursor, { xPercent: -50, yPercent: -50, scale: 0.3, autoAlpha: 0 })
  viewport.addEventListener("pointerenter", showCursor)
  viewport.addEventListener("pointermove", overCarousel)
  viewport.addEventListener("pointerleave", hideCursor)
  viewport.addEventListener("pointerdown", pressCursor)
  window.addEventListener("pointerup", releaseCursor)

  // --- the studio deck: the top photo is dealt to the back --------------------

  const deckCards = all(".deck-card")
  let deckIndex = 0
  const rest = (depth: number) => ({
    xPercent: depth * 7,
    yPercent: depth * -6,
    rotation: depth * 2.6 - 1.5,
    scale: 1 - depth * 0.06,
    filter: `brightness(${1 - depth * 0.2})`
  })
  const deal = (index: number, animate: boolean) => {
    const count = deckCards.length
    const forward = ((index - deckIndex) % count + count) % count === 1
    deckCards.forEach((card, i) => {
      const depth = ((i - index) % count + count) % count
      const wasTop = ((i - deckIndex) % count + count) % count === 0
      gsap.killTweensOf(card)
      if (!animate) {
        gsap.set(card, { ...rest(depth), zIndex: count - depth })
      } else if (forward && wasTop) {
        // The top card lifts clear, in front of everything, then goes under.
        gsap.timeline()
          .set(card, { zIndex: count + 1 })
          .to(card, { xPercent: -112, rotation: -14, duration: 0.45, ease: "power3.in" })
          .set(card, { zIndex: 0 })
          .to(card, { ...rest(depth), duration: 0.7, ease: "expo.out" })
          .set(card, { zIndex: count - depth })
      } else {
        // The order of the others is set at once, never tweened: two cards
        // must not share a place in the stack, even for a frame. On a deal
        // they wait for the top card to leave, so the next one is uncovered
        // where it lies and then steps up.
        gsap.set(card, { zIndex: count - depth })
        gsap.to(card, { ...rest(depth), duration: 0.8, ease: "expo.out", delay: forward ? 0.32 : 0 })
      }
    })
    deckIndex = index
  }
  deal(0, false)

  // --- small things -------------------------------------------------------------

  // Hoverable text rolls over: each letter slides up and its copy follows it
  // in from below, one letter after the next.
  const rolls = all(".roll").map((text) => {
    const host = text.closest<HTMLElement>("button, a, .service") ?? text
    const letters = all(".roll-letter", text)
    const over = () =>
      gsap.to(letters, {
        yPercent: -100,
        duration: 0.5,
        ease: "power3.out",
        stagger: { each: 0.018, from: "start" },
        overwrite: true
      })
    const out = () =>
      gsap.to(letters, {
        yPercent: 0,
        duration: 0.45,
        ease: "power3.out",
        stagger: { each: 0.014, from: "end" },
        overwrite: true
      })
    host.addEventListener("pointerenter", over)
    host.addEventListener("pointerleave", out)
    return () => {
      host.removeEventListener("pointerenter", over)
      host.removeEventListener("pointerleave", out)
    }
  })

  // Button labels shuffle and settle. The width is held, so the button keeps its shape.
  // One listener for the page, so a label drawn again later is still found.
  const scrambleOver = (event: PointerEvent) => {
    const host = (event.target as Element).closest<HTMLElement>("button, a")
    if (host === null || (event.relatedTarget instanceof Node && host.contains(event.relatedTarget))) return
    const label = host.querySelector<HTMLElement>(".scramble")
    if (label === null) return
    if (label.style.width === "") label.style.width = `${label.offsetWidth}px`
    gsap.to(label, {
      duration: 0.7,
      ease: "none",
      scrambleText: { text: label.dataset.text ?? "", chars: "lowerCase", speed: 0.5, revealDelay: 0.12 },
      overwrite: true
    })
  }
  root.addEventListener("pointerover", scrambleOver)
  const scrambles = [() => root.removeEventListener("pointerover", scrambleOver)]

  // The part leans a little toward the pointer.
  const leanX = gsap.quickTo(rig, "pointerX", { duration: 1.2, ease: "power3.out" })
  const leanY = gsap.quickTo(rig, "pointerY", { duration: 1.2, ease: "power3.out" })
  const follow = (event: PointerEvent) => {
    leanX((event.clientX / window.innerWidth) * 2 - 1)
    leanY((event.clientY / window.innerHeight) * 2 - 1)
  }
  window.addEventListener("pointermove", follow)

  // The phone menu opens as a circle from its button.
  const menu = root.querySelector<HTMLElement>(".menu")!
  const menuMotion = gsap.timeline({ paused: true })
    .set(menu, { autoAlpha: 1 })
    .fromTo(
      menu,
      { clipPath: "circle(0% at 100% 0%)" },
      { clipPath: "circle(150% at 100% 0%)", duration: 0.8, ease: "power3.inOut" }
    )
    .fromTo(
      all(".menu li", menu),
      { yPercent: 60, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 0.6, stagger: 0.06, ease: "expo.out" },
      0.35
    )

  // --- the route ------------------------------------------------------------------

  const media = gsap.matchMedia()
  const reveals = bodies.map(revealOf)

  // The footer follows the stage and reveals like a panel, when it arrives.
  const foot = root.querySelector<HTMLElement>(".site-foot")
  const footReveal = foot === null ? undefined : revealOf(foot)
  const footTrigger = foot === null || footReveal === undefined ? undefined : ScrollTrigger.create({
    trigger: foot,
    start: "top 82%",
    onEnter: () => footReveal.timeScale(1).play(),
    onLeaveBack: () => footReveal.timeScale(1.6).reverse()
  })
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) footReveal?.progress(1)

  // The header and the rail belong to the stage. They step aside for the footer.
  const aside = (targets: string, start: string) =>
    foot === null ? undefined : ScrollTrigger.create({
      trigger: foot,
      start,
      onEnter: () => gsap.to(all(targets), { autoAlpha: 0, duration: 0.3, overwrite: "auto" }),
      onLeaveBack: () => gsap.to(all(targets), { autoAlpha: 1, duration: 0.3, overwrite: "auto" })
    })
  const asides = [aside(".rail", "top 72%"), aside(".top", "top 96px")]

  media.add(STAGED, () => {
    const shown = bodies.map(() => false)
    const labels = [0]
    const revealAt = [0]
    // The scrub eases the playhead after the scroll stops, so the panels are
    // synced to the playhead itself and not to the scroll events.
    const master = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onUpdate: () => sync(master.time())
    })

    gsap.set(grounds.slice(1), { clipPath: "circle(0% at 50% 50%)" })

    // Where the piece is, as a plain function of where the timeline is. It is
    // not tweened: a tween remembers where it started from, and the same
    // moment could then look different going back than it did going forward.
    const sineInOut = gsap.parseEase("sine.inOut")
    const powerInOut = gsap.parseEase("power2.inOut")
    const part = (from: number, length: number, at: number) =>
      gsap.utils.clamp(0, 1, (at - from) / length)
    const mix = (a: number, b: number, t: number) => a + (b - a) * t
    const placePiece = (time: number) => {
      let i = 0
      while (i < route.length && time >= labels[i + 1]!) i++
      const here = poses[i]!
      if (i === route.length) {
        Object.assign(rig, here, { profile: i, spin: i * 2, opacity: 1 })
        return
      }
      const next = poses[i + 1]!
      const at = time - (labels[i]! + HOLD)
      if (route[i] === "wipe") {
        // ── Across the screen, changing shape on the way.
        const t = sineInOut(part(0.05, 2, at))
        rig.x = mix(here.x, next.x, t)
        rig.y = mix(here.y, next.y, t)
        rig.scale = mix(here.scale, next.scale, t)
        rig.endOn = mix(here.endOn, next.endOn, t)
        rig.profile = i + t
        rig.spin = (i + t) * 2
        rig.opacity = 1
      } else if (at < 0.7) {
        // ◯ To the middle, turning to face us, then toward us until it is gone.
        const t = sineInOut(part(0, 0.3, at))
        rig.x = mix(here.x, 0, t)
        rig.y = mix(here.y, 0, t)
        rig.endOn = mix(here.endOn, 1, t)
        // The same curve in and out, so it reads the same in both directions.
        rig.scale = at < 0.3 ? mix(here.scale, 0.85, t) : mix(0.85, 7.5, powerInOut(part(0.3, 0.42, at)))
        rig.profile = i
        rig.spin = i * 2
        rig.opacity = 1 - part(0.55, 0.14, at)
      } else {
        // The next piece arrives from close up and settles in its place.
        const t = sineInOut(part(0.7, 0.3, at))
        rig.x = mix(next.x * 0.6, next.x, t)
        rig.y = mix(next.y * 0.6, next.y, t)
        rig.scale = mix(3.2, next.scale, t)
        rig.endOn = mix(0.8, next.endOn, t)
        rig.profile = i + 1
        rig.spin = (i + 1) * 2
        rig.opacity = part(0.7, 0.12, at)
      }
    }

    route.forEach((kind, i) => {
      const start = labels[i]! + HOLD
      // The old words leave as soon as the scroll sets off, so the piece
      // makes its move alone.
      master.to(bodies[i]!, { autoAlpha: 0, yPercent: -5, duration: 0.4, ease: "power2.in" }, labels[i]! + 0.1)

      if (kind === "iris") {
        // ◯ The part comes to the middle and turns to face us: a circle.
        // The circle opens until it is the next panel.
        master.fromTo(
          grounds[i + 1]!,
          { clipPath: "circle(0% at 50% 50%)" },
          { clipPath: "circle(72% at 50% 50%)", duration: 0.42, ease: "power2.inOut" },
          start + 0.3
        )
        revealAt.push(start + 0.68)
      } else {
        // ── The part crosses the screen, and the next panel follows it across.
        const fromRight = i % 4 === 1
        master.fromTo(
          grounds[i + 1]!,
          { clipPath: fromRight ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 0% 100%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 0.62, ease: "power3.inOut" },
          start + 0.75
        )
        revealAt.push(start + 1.4)
      }
      labels.push(start + (kind === "wipe" ? WIPE : CROSSING))
    })
    const total = labels[labels.length - 1]! + HOLD
    master.to({}, { duration: total }, 0)

    const rail = root.querySelector<HTMLElement>(".rail-fill")
    if (rail !== null) {
      master.fromTo(rail, { scaleY: 0 }, { scaleY: 1, duration: total, ease: "none" }, 0)
    }

    function sync(time: number) {
      placePiece(time)
      let current = 0
      bodies.forEach((_, i) => {
        const past = time >= revealAt[i]! - 0.001
        // Going back, a panel's words leave the moment the scroll sets off,
        // long before the panel under it has its own words back.
        const left = i > 0 && time < labels[i]! - 0.1
        if (past && !shown[i]) {
          shown[i] = true
          reveals[i]!.timeScale(1).play()
        } else if (left && shown[i]) {
          shown[i] = false
          reveals[i]!.timeScale(2.2).reverse()
        }
        if (shown[i] || past) current = i
      })
      // Bodies overlap, so only the panel in view may take the pointer.
      bodies.forEach((body, i) => body.toggleAttribute("data-live", i === current))
      // The Drag label belongs to the work panel and leaves with it.
      if (current !== WORK_PANEL) hideCursor()
      enter(current)
    }

    const trigger = ScrollTrigger.create({
      animation: master,
      trigger: root.querySelector(".track"),
      start: "top top",
      end: "bottom bottom",
      // A long, soft catch-up, so the piece glides to where the scroll is.
      scrub: 1.6,
      snap: {
        snapTo: labels.map((label) => label / total),
        // Settling on a panel is slow enough to watch the piece arrive.
        duration: { min: 0.8, max: 2.4 },
        delay: 0.18,
        ease: "sine.inOut",
        // Snap to the nearest panel, however fast the scroll was.
        inertia: false
      },
      onRefresh: () => sync(master.time())
    })

    // The page opens on the hero.
    const opening = gsap.timeline()
      // The opening has a number of its own, so it cannot fight the scroll.
      .fromTo(rig, { intro: 0 }, { intro: 1, duration: 1.8, ease: "expo.out" }, 0.1)
      .fromTo(".top", { yPercent: -100 }, { yPercent: 0, duration: 1, ease: "expo.out" }, 0.2)
      .fromTo(".rail", { autoAlpha: 0 }, { autoAlpha: 1, duration: 1 }, 0.6)
    sync(master.time())

    // A jump of more than one panel would race through every transition on
    // the way. So the page in view breaks into particles, the scroll moves
    // while nothing can be seen, and the particles settle as the new page.
    const stage = root.querySelector<HTMLElement>(".stage")!
    let crossingNow: gsap.core.Timeline | undefined
    const cross = (panel: number, y: number) => {
      const from = Math.max(0, panelNow)
      paintPanel(bodies[from]!, stage, crossing.from)
      crossing.groundFrom = getComputedStyle(grounds[from]!).backgroundColor
      crossing.direction = panel > from ? 1 : -1
      crossing.groundTo = crossing.groundFrom
      crossing.progress = 0
      crossing.cover = 1
      crossing.painted += 1
      root.setAttribute("data-crossing", "")

      // Move, and put the new panel in its finished state, all out of sight.
      // This waits until the part has faded, or it would be seen jumping to
      // its new place.
      const arrive = () => {
        window.scrollTo(0, y)
        master.progress(labels[panel]! / total)
        reveals.forEach((reveal, i) => reveal.progress(i === panel ? 1 : reveal.progress()))
        paintPanel(bodies[panel]!, stage, crossing.to)
        crossing.groundTo = getComputedStyle(grounds[panel]!).backgroundColor
        crossing.painted += 1
      }

      crossingNow = gsap.timeline({
        onComplete: () => {
          crossingNow = undefined
        }
      })
        .fromTo(rig, { veil: 1 }, { veil: 0, duration: 0.32, ease: "power2.in" }, 0)
        .to(crossing, { progress: 1, duration: 2.2, ease: "power2.inOut" }, 0)
        .call(arrive, [], 0.34)
        .to(rig, { veil: 1, duration: 0.7, ease: "power2.out" }, 1.6)
        // The real page takes over from its likeness.
        .call(() => root.removeAttribute("data-crossing"))
        .to(crossing, { cover: 0, duration: 0.3, ease: "none" })
    }

    travelTo = (panel) => {
      const y = trigger.start + (labels[panel]! / total) * (trigger.end - trigger.start)
      if (crossingNow !== undefined) return
      // The title always crosses, so going home never looks like a plain scroll.
      const far = Math.abs(panel - panelNow) > 1 || (panel === 0 && panelNow > 0)
      if (far && crossing.ready) {
        cross(panel, y)
        return
      }
      gsap.to(window, {
        scrollTo: y,
        duration: gsap.utils.clamp(2.4, 3.6, Math.abs(y - window.scrollY) / 650),
        ease: "sine.inOut",
        overwrite: true
      })
    }

    return () => {
      opening.kill()
      rig.intro = 1
      crossingNow?.kill()
      root.removeAttribute("data-crossing")
      gsap.set(crossing, { cover: 0, progress: 0 })
      gsap.set(rig, { veil: 1 })
      travelTo = () => {}
      reveals.forEach((reveal) => reveal.pause(0))
      bodies.forEach((body) => body.removeAttribute("data-live"))
      gsap.set([...bodies, ...grounds], { clearProps: "all" })
    }
  })

  media.add(`not all and ${STAGED}`, () => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    // The part stays put behind the page and changes shape as the page goes by.
    gsap.set(rig, { x: 0.5, y: 0.42, scale: 0.7, endOn: 0, spin: 0, profile: 0, opacity: 0.3 })
    if (still) {
      reveals.forEach((reveal) => reveal.progress(1))
    } else {
      gsap.to(rig, {
        profile: poses.length - 1,
        spin: 10,
        ease: "none",
        scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: 1 }
      })
    }
    panels.forEach((panel, i) => {
      ScrollTrigger.create({
        trigger: panel,
        start: "top 72%",
        end: "bottom 28%",
        onEnter: () => reveals[i]!.play(),
        onToggle: (self) => self.isActive && enter(i)
      })
    })
    travelTo = (panel) =>
      gsap.to(window, {
        scrollTo: { y: panels[panel]!, offsetY: 0 },
        duration: still ? 0 : 1.1,
        ease: "power2.inOut",
        overwrite: true
      })
    return () => {
      travelTo = () => {}
      reveals.forEach((reveal) => reveal.pause(0))
    }
  })

  const refit = () => {
    draggable.applyBounds(measure())
    gsap.set(track, { x: stops[workIndex] ?? 0 })
    parallax()
  }
  window.addEventListener("resize", refit)
  // Layout is only final once the typeface has arrived.
  document.fonts.ready.then(() => {
    refit()
    ScrollTrigger.refresh()
  })
  parallax()

  return {
    direct: (next) => {
      const previous = direction
      direction = next
      if (previous === undefined) return
      if (next.work !== previous.work) showWork(next.work)
      if (next.deck !== previous.deck) deal(next.deck, true)
      if (next.menuOpen !== previous.menuOpen) {
        if (next.menuOpen) menuMotion.timeScale(1).play()
        else menuMotion.timeScale(1.6).reverse()
      }
      if (next.travel.count !== previous.travel.count) travelTo(next.travel.panel)
    },
    dispose: () => {
      media.revert()
      menuMotion.kill()
      reveals.forEach((reveal) => reveal.kill())
      draggable.kill()
      viewport.removeEventListener("pointerenter", showCursor)
      viewport.removeEventListener("pointermove", overCarousel)
      viewport.removeEventListener("pointerleave", hideCursor)
      viewport.removeEventListener("pointerdown", pressCursor)
      window.removeEventListener("pointerup", releaseCursor)
      window.removeEventListener("pointermove", follow)
      window.removeEventListener("resize", refit)
      rolls.forEach((remove) => remove())
      scrambles.forEach((remove) => remove())
      footTrigger?.kill()
      asides.forEach((trigger) => trigger?.kill())
      footReveal?.kill()
    }
  }
}
