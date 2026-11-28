/**
 * How the case-study pages move. The list is one long scroll in which each
 * project opens as it reaches the middle of the screen. Each project's own
 * page then arrives in a way borrowed from its subject:
 *
 *   receipt   Azenta's pictures print out, a strip at a time, like a till roll.
 *   route     Kasara's line fills as you scroll, and each picture pulls in from its side.
 *   terminal  Fungi's headings are typed, and its pictures switch on.
 *   phones    Edesur's five screens drift at different speeds as you pass them.
 */
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

gsap.registerPlugin(ScrollTrigger)

export const caseMotion = (root: HTMLElement): () => void => {
  window.scrollTo(0, 0)
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector))
  if (still) {
    gsap.set(all("[data-c]"), { autoAlpha: 1 })
    return () => {}
  }

  const context = gsap.context(() => {
    // Arriving: the headline rises line by line, then the rest.
    gsap.timeline({ defaults: { ease: "expo.out" } })
      .fromTo(all("[data-c=line]"), { yPercent: 118, autoAlpha: 1 }, { yPercent: 0, duration: 1.2, stagger: 0.09 }, 0.1)
      .fromTo(all("[data-c=fade]"), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.07, ease: "power3.out" }, 0.35)
      .fromTo(all(".in-play"), { autoAlpha: 0, x: -16 }, { autoAlpha: 1, x: 0, duration: 0.9, ease: "power3.out" }, 0.6)
    // The gold piece turns over slowly, catching the light.
    gsap.to(all(".gold-piece"), { rotationY: 360, duration: 6, ease: "none", repeat: -1, transformOrigin: "50% 50%" })

    // The list: each picture opens from a slot, and its name slides against it.
    all(".case-row").forEach((row) => {
      const shot = row.querySelector(".case-row-shot")
      const picture = row.querySelectorAll(".browser, .phone")
      const words = row.querySelector(".case-row-words")
      gsap.timeline({ scrollTrigger: { trigger: row, start: "top 88%", end: "top 28%", scrub: 0.8 } })
        .fromTo(shot, { clipPath: "inset(38% 12% 38% 12%)" }, { clipPath: "inset(0% 0% 0% 0%)", ease: "power2.out" }, 0)
        .fromTo(picture, { scale: 1.3 }, { scale: 1, ease: "power2.out" }, 0)
        .fromTo(words, { xPercent: -8, autoAlpha: 0.2 }, { xPercent: 0, autoAlpha: 1, ease: "power2.out" }, 0)
    })

    // A case study's cover opens wide as the page starts to move.
    all(".case-cover").forEach((cover) => {
      gsap.fromTo(cover, { clipPath: "inset(0% 9% 0% 9%)" }, {
        clipPath: "inset(0% 0% 0% 0%)",
        ease: "none",
        scrollTrigger: { trigger: cover, start: "top 85%", end: "top 20%", scrub: 0.8 }
      })
    })

    const style = root.dataset.style
    const points = all(".case-point")
    points.forEach((point, index) => {
      const words = point.querySelector(".case-point-words")
      const figure = point.querySelector("figure")
      const heading = point.querySelector("h3")
      const enter = { trigger: point, start: "top 78%" }
      gsap.fromTo(words, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1, ease: "power3.out", scrollTrigger: enter })

      if (style === "receipt") {
        // Printed, a strip at a time.
        gsap.fromTo(figure, { clipPath: "inset(0% 0% 100% 0%)", y: -18 }, {
          clipPath: "inset(0% 0% 0% 0%)",
          y: 0,
          duration: 1.5,
          ease: "steps(14)",
          scrollTrigger: enter
        })
      } else if (style === "route") {
        // Pulled in from its own side of the line.
        gsap.fromTo(figure, { xPercent: index % 2 === 0 ? 14 : -14, autoAlpha: 0 }, {
          xPercent: 0,
          autoAlpha: 1,
          ease: "power2.out",
          scrollTrigger: { trigger: point, start: "top 85%", end: "top 40%", scrub: 0.8 }
        })
      } else if (style === "terminal") {
        // The heading is typed, and the picture switches on.
        gsap.fromTo(heading, { clipPath: "inset(0% 100% 0% 0%)" }, {
          clipPath: "inset(0% 0% 0% 0%)",
          duration: 0.9,
          ease: `steps(${Math.max(8, heading?.textContent?.length ?? 8)})`,
          scrollTrigger: enter
        })
        gsap.fromTo(figure, { autoAlpha: 0, scale: 0.96, filter: "brightness(2.2)" }, {
          autoAlpha: 1,
          scale: 1,
          filter: "brightness(1)",
          duration: 0.7,
          ease: "power2.out",
          delay: 0.35,
          scrollTrigger: enter
        })
      } else {
        // A screen lifted up to look at.
        gsap.fromTo(figure, { yPercent: 16, rotation: index % 2 === 0 ? 5 : -5, autoAlpha: 0 }, {
          yPercent: 0,
          rotation: 0,
          autoAlpha: 1,
          ease: "power2.out",
          scrollTrigger: { trigger: point, start: "top 88%", end: "top 38%", scrub: 0.8 }
        })
      }
    })

    // Kasara's line fills from the first reason to the last.
    const line = root.querySelector(".case-line span")
    if (style === "route" && line !== null) {
      gsap.fromTo(line, { scaleY: 0 }, {
        scaleY: 1,
        ease: "none",
        scrollTrigger: { trigger: ".case-points", start: "top 60%", end: "bottom 70%", scrub: 0.6 }
      })
    }

    // Edesur's five screens pass at five speeds.
    all(".case-phones .phone").forEach((phone, index) => {
      gsap.fromTo(phone, { yPercent: [18, -6, 26, -12, 14][index] ?? 0 }, {
        yPercent: [-14, 10, -22, 14, -8][index] ?? 0,
        ease: "none",
        scrollTrigger: { trigger: ".case-phones", start: "top bottom", end: "bottom top", scrub: 0.6 }
      })
    })

    gsap.fromTo(all(".case-next"), { autoAlpha: 0, y: 30 }, {
      autoAlpha: 1,
      y: 0,
      duration: 1,
      ease: "power3.out",
      scrollTrigger: { trigger: ".case-next", start: "top 90%" }
    })
  }, root)

  // Pictures arrive after the page: measure again once they have.
  const refresh = () => ScrollTrigger.refresh()
  all("img").forEach((picture) => picture.addEventListener("load", refresh, { once: true }))
  document.fonts.ready.then(refresh)

  return () => context.revert()
}
