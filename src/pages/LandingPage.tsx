import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useBooks } from '@/store/useBooks'
import '@/styles/landing.css'

type RGB = [number, number, number]

interface CharNode {
  el: HTMLSpanElement
  hl: boolean
}

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const smoothstep = (x: number) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  Math.round(mix(a[0], b[0], t)),
  Math.round(mix(a[1], b[1], t)),
  Math.round(mix(a[2], b[2], t)),
]

// Colors tuned to public/aileen-logo.png
const BOWL_OUT: RGB = [255, 255, 255]     // #ffffff
const BOWL_RIM: RGB = [228, 222, 245]     // #e4def5 (soft silver-lavender mist)
const BOWL_CORE: RGB = [165, 187, 242]    // #a5bbf2 (luminous periwinkle sky)

const INK_FINAL: RGB = [22, 22, 29]       // #16161d (logo obsidian)
const INK_HL: RGB = [75, 92, 150]         // #4b5c96 (periwinkle indigo highlight)
const REVEAL_ACCENT: RGB = [108, 127, 209] // #6c7fd1 (periwinkle mid-reveal)
const GHOST_WHITE: RGB = [255, 255, 255]

const DARK_GHOST: RGB = [102, 98, 124]    // #66627c
const DARK_ACCENT: RGB = [214, 180, 138]  // #d6b48a (champagne gold mid-reveal)
const DARK_FINAL: RGB = [255, 255, 255]

// Exact Halden scroll keyframe table
const SCROLL_KEYS: { q: number; tip: number; half: number; soft: number }[] = [
  { q: 0.0, tip: 0.3, half: 0.34, soft: 0.22 },
  { q: 0.03, tip: 0.45, half: 0.38, soft: 0.26 },
  { q: 0.08, tip: 0.65, half: 0.38, soft: 0.22 },
  { q: 0.18, tip: 0.8, half: 0.38, soft: 0.22 },
  { q: 0.4, tip: 0.95, half: 0.38, soft: 0.19 },
  { q: 0.66, tip: 1.05, half: 0.46, soft: 0.16 },
  { q: 0.87, tip: 1.05, half: 0.66, soft: 0.13 },
  { q: 1.15, tip: 1.1, half: 0.9, soft: 0.1 },
  { q: 1.43, tip: 1.3, half: 1.6, soft: 0.1 },
  { q: 1.8, tip: 2.4, half: 3.0, soft: 0.1 },
]

function sampleScroll(q: number) {
  if (q <= SCROLL_KEYS[0].q) return { ...SCROLL_KEYS[0] }
  const last = SCROLL_KEYS[SCROLL_KEYS.length - 1]
  if (q >= last.q) return { ...last }
  for (let i = 0; i < SCROLL_KEYS.length - 1; i++) {
    const a = SCROLL_KEYS[i]
    const b = SCROLL_KEYS[i + 1]
    if (q >= a.q && q <= b.q) {
      const f = (q - a.q) / (b.q - a.q)
      return {
        q,
        tip: mix(a.tip, b.tip, f),
        half: mix(a.half, b.half, f),
        soft: mix(a.soft, b.soft, f),
      }
    }
  }
  return { ...last }
}

type IntlSegmenterCtor = new (
  loc: string,
  opts: { granularity: 'grapheme' | 'word' },
) => { segment: (s: string) => Iterable<{ segment: string }> }

/** Segment text into Thai-safe grapheme clusters so combining vowels/tones never detach */
function splitGraphemes(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: IntlSegmenterCtor }).Segmenter
  if (Seg) {
    const seg = new Seg('th', { granularity: 'grapheme' })
    return Array.from(seg.segment(text), (s) => s.segment)
  }
  return Array.from(text)
}

/** Segment text into Thai-safe words so long space-less Thai clauses wrap cleanly on iPhone */
function splitWords(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: IntlSegmenterCtor }).Segmenter
  if (Seg) {
    const seg = new Seg('th', { granularity: 'word' })
    return Array.from(seg.segment(text), (s) => s.segment)
  }
  return text.split(/(\s+)/).filter(Boolean)
}

function splitToChars(el: HTMLElement): CharNode[] {
  const out: CharNode[] = []
  const hasWordSeg = Boolean((Intl as unknown as { Segmenter?: IntlSegmenterCtor }).Segmenter)
  const walk = (node: ChildNode, hl: boolean): Node[] => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? ''
      const tokens = splitWords(text)
      const nodes: Node[] = []
      let prevWasWord = false
      for (const tok of tokens) {
        if (!tok) continue
        if (/^\s+$/.test(tok)) {
          nodes.push(document.createTextNode(tok))
          prevWasWord = false
        } else {
          if (prevWasWord) nodes.push(document.createElement('wbr'))
          if (hasWordSeg) {
            const w = document.createElement('span')
            w.className = 'lp-word'
            for (const g of splitGraphemes(tok)) {
              const s = document.createElement('span')
              s.className = 'lp-ch'
              s.textContent = g
              w.appendChild(s)
              out.push({ el: s, hl })
            }
            nodes.push(w)
          } else {
            for (const g of splitGraphemes(tok)) {
              const s = document.createElement('span')
              s.className = 'lp-ch'
              s.textContent = g
              nodes.push(s)
              out.push({ el: s, hl })
            }
          }
          prevWasWord = true
        }
      }
      return nodes
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      const elem = node as HTMLElement
      if (elem.tagName === 'BR') return [document.createElement('br')]
      const isHl = hl || elem.classList.contains('hl')
      const frag: Node[] = []
      Array.from(elem.childNodes).forEach((c) => frag.push(...walk(c, isHl)))
      return frag
    }
    return []
  }

  const children = Array.from(el.childNodes)
  const built: Node[] = []
  for (const c of children) built.push(...walk(c, false))
  el.textContent = ''
  for (const n of built) el.appendChild(n)
  return out
}

function paint(
  chars: CharNode[],
  p: number,
  spread: number,
  finalCol: RGB,
  accentCol: RGB,
  ghostCol: RGB,
  hlCol?: RGB,
) {
  const n = chars.length || 1
  for (let i = 0; i < chars.length; i++) {
    const { el, hl } = chars[i]
    const t = clamp((p * (1 + spread) - i / n) / spread)
    let alpha = 0
    let blur = 8
    let rgb: RGB = ghostCol
    if (t <= 0) {
      alpha = 0
      blur = 8
      rgb = ghostCol
    } else if (t < 0.35) {
      const k = t / 0.35
      alpha = k
      blur = mix(8, 1.5, k)
      rgb = ghostCol
    } else if (t < 0.7) {
      const k = (t - 0.35) / 0.35
      alpha = 1
      blur = mix(1.5, 0, k)
      rgb = mixRGB(ghostCol, accentCol, k)
    } else {
      const k = (t - 0.7) / 0.3
      alpha = 1
      blur = 0
      rgb = mixRGB(accentCol, hl && hlCol ? hlCol : finalCol, k)
    }
    el.style.color = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`
    el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none'
  }
}

function ChevronDot() {
  return (
    <span className="lp-dot" aria-hidden="true">
      <svg viewBox="0 0 12 12" fill="none">
        <path
          d="M4.5 2.5 8 6l-3.5 3.5"
          stroke="#16161d"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

const MODULES = [
  {
    title: 'สมุดรายวันซื้อ',
    sub: 'ซ. · ซื้อเชื่อ',
    to: '/journal/purchase',
    delay: '1.25s',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 6h16l-1.5 9h-13L4 6Z" />
        <path d="M9 19.5a1 1 0 1 0 0 .01M17 19.5a1 1 0 1 0 0 .01" />
      </svg>
    ),
  },
  {
    title: 'สมุดรายวันขาย',
    sub: 'ข. · ขายเชื่อ',
    to: '/journal/sales',
    delay: '1.32s',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 10h18M5 6h14l2 4v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8l2-4Z" />
      </svg>
    ),
  },
  {
    title: 'สมุดรับเงิน',
    sub: 'ร. · รับเงินสด',
    to: '/journal/receipt',
    delay: '1.39s',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 7 7 17M7 9v8h8" />
      </svg>
    ),
  },
  {
    title: 'สมุดจ่ายเงิน',
    sub: 'จ. · จ่ายเงินสด',
    to: '/journal/payment',
    delay: '1.46s',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    ),
  },
  {
    title: 'สมุดทั่วไป',
    sub: 'ท. · ปรับปรุง/คืน',
    to: '/journal/general',
    delay: '1.42s',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M8 9h8M8 13h8M8 17h5" />
      </svg>
    ),
  },
  {
    title: 'แยกประเภท GL',
    sub: 'ตัว T · 3 ช่อง',
    to: '/ledger',
    delay: '1.49s',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7h16M12 7v13" />
      </svg>
    ),
  },
  {
    title: 'บัญชีย่อย ลน./จน.',
    sub: 'เทียบคุมอัตโนมัติ',
    to: '/sub/debtor',
    delay: '1.56s',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
        <path d="M16 11h5M18.5 8.5v5" />
      </svg>
    ),
  },
  {
    title: 'งบทดลอง',
    sub: 'สมดุล 254,060',
    to: '/trial',
    delay: '1.63s',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 4v16M5 8h14M6 8l-2 6h4l-2-6Zm12 0-2 6h4l-2-6Z" />
      </svg>
    ),
  },
]

export function LandingPage() {
  const navigate = useNavigate()
  const loadSample = useBooks((s) => s.loadSample)
  const [ready, setReady] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const heroLayerRef = useRef<HTMLDivElement>(null)
  const scrollCueRef = useRef<HTMLDivElement>(null)
  const h1Ref = useRef<HTMLHeadingElement>(null)
  const stmtRef = useRef<HTMLParagraphElement>(null)
  const stmtChipsRef = useRef<HTMLDivElement>(null)
  const splitRef = useRef<HTMLElement>(null)
  const h2Ref = useRef<HTMLHeadingElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const creditRef = useRef<HTMLDivElement>(null)
  const artRef = useRef<HTMLImageElement>(null)

  const openSampleDashboard = () => {
    loadSample()
    toast.success('โหลดรายการค้าตัวอย่างแล้ว', {
      description: '20 รายการ ครบทั้ง 5 เล่ม · งบทดลองสมดุลที่ 254,060.00 บาท',
    })
    navigate('/dashboard')
  }

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    window.scrollTo({ top: 0 })

    const canvas = canvasRef.current
    const h1 = h1Ref.current
    const stmt = stmtRef.current
    const h2 = h2Ref.current
    if (!canvas || !h1 || !stmt || !h2) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Preserve original HTML for StrictMode clean unmount/remount
    const origH1 = h1.innerHTML
    const origStmt = stmt.innerHTML
    const origH2 = h2.innerHTML

    const c1 = splitToChars(h1)
    const cStmt = splitToChars(stmt)
    const c2 = splitToChars(h2)

    paint(c1, 0, 0.35, INK_FINAL, REVEAL_ACCENT, GHOST_WHITE, INK_HL)
    paint(cStmt, 0, 0.16, INK_FINAL, REVEAL_ACCENT, GHOST_WHITE, INK_HL)
    paint(c2, 0, 0.35, DARK_FINAL, DARK_ACCENT, DARK_GHOST)

    const W = 96
    const H = 60
    const imgData = ctx.createImageData(W, H)
    const data = imgData.data
    const NSEG = 48
    const curveX = new Float32Array(NSEG)
    const curveY = new Float32Array(NSEG)

    const cur = { tip: -0.3, half: 0.3, soft: 0.1 }
    const tgt = { tip: 0.3, half: 0.34, soft: 0.22 }
    const pointer = { tx: 0, ty: 0, cx: 0, cy: 0 }
    let inIntro = true
    const t0 = performance.now()

    const onPointerMove = (e: PointerEvent) => {
      const vw = window.innerWidth || 1
      const vh = window.innerHeight || 1
      pointer.tx = (e.clientX / vw - 0.5) * 2
      pointer.ty = (e.clientY / vh - 0.5) * 2
    }

    const onScroll = () => {
      const isMobile = window.innerWidth <= 1023
      const vh = window.innerHeight || 1
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh)
      const scrollPct = clamp(window.scrollY / maxScroll)
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${scrollPct.toFixed(4)})`
      }

      const q = window.scrollY / vh
      const sampled = sampleScroll(q)
      tgt.tip = sampled.tip
      tgt.half = sampled.half
      tgt.soft = sampled.soft

      // Scroll cue hide once user begins scrolling
      scrollCueRef.current?.classList.toggle('hide', q > 0.05)

      // Smooth cinematic hero parallax exit (gentler on mobile flex layout so hero stays readable)
      if (heroLayerRef.current) {
        const exit = isMobile ? clamp((q - 0.12) / 0.72) : clamp(q / 0.62)
        const easeExit = smoothstep(exit)
        heroLayerRef.current.style.transform = `translate3d(0, ${(-easeExit * (isMobile ? 16 : 28)).toFixed(1)}px, 0) scale(${(1 - easeExit * (isMobile ? 0.012 : 0.025)).toFixed(4)})`
        heroLayerRef.current.style.opacity = `${(1 - easeExit * 0.92).toFixed(3)}`
        heroLayerRef.current.style.filter = !isMobile && easeExit > 0.04 ? `blur(${(easeExit * 4.5).toFixed(2)}px)` : 'none'
      }

      // Statement rise, subtle scale settle, & letter reveal
      const stmtStart = isMobile ? 0.48 : 0.56
      const stmtSpan = isMobile ? 1.55 : 2.03
      const s = clamp((q - (isMobile ? 0.52 : 0.69)) / (isMobile ? 0.65 : 0.74))
      const dy = (isMobile ? 0.09 : 0.205) * (1 - s) * (1 - s) * vh
      const stScale = isMobile ? 1 : 0.96 + 0.04 * smoothstep(s)
      stmt.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0) scale(${stScale.toFixed(4)})`

      const p = clamp((q - stmtStart) / stmtSpan)
      paint(cStmt, p, 0.16, INK_FINAL, REVEAL_ACCENT, GHOST_WHITE, INK_HL)
      stmtChipsRef.current?.classList.toggle('on', p > 0.68)

      // Morphing nav CTA
      navRef.current?.classList.toggle('on', p > 0.35)

      // Dark split guide line draw, headline, row fade-up, and right art zoom-out + subtle parallax
      if (splitRef.current) {
        const splitTop = splitRef.current.getBoundingClientRect().top
        const p2 = clamp((0.8 - splitTop / vh) / 0.65)
        splitRef.current.classList.toggle('in-view', p2 > 0.06)
        paint(c2, p2, 0.35, DARK_FINAL, DARK_ACCENT, DARK_GHOST)

        const showRow = p2 > 0.88
        rowRef.current?.classList.toggle('on', showRow)
        actionsRef.current?.classList.toggle('on', showRow)
        creditRef.current?.classList.toggle('on', showRow)

        if (artRef.current) {
          const arrive = clamp(1 - splitTop / vh)
          const sc = 1.1 - 0.1 * arrive
          const ty = (1 - arrive) * 26
          artRef.current.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(4)})`
        }
      }
    }

    const drawBowl = (t: number) => {
      pointer.cx += (pointer.tx - pointer.cx) * 0.06
      pointer.cy += (pointer.ty - pointer.cy) * 0.06

      const aspect = (window.innerWidth || 1) / (window.innerHeight || 1)
      const tip = cur.tip + Math.sin(t * 0.00033 + 1.3) * 0.02 + pointer.cy * 0.018
      const half = cur.half + Math.sin(t * 0.0005) * 0.015
      const centerShift = pointer.cx * 0.032
      const soft = Math.max(0.04, cur.soft)

      const yStart = -0.3
      const denom = Math.max(0.001, tip)
      for (let k = 0; k < NSEG; k++) {
        const f = k / (NSEG - 1)
        const yy = mix(yStart, tip, f)
        const u = Math.max(0, 1 - yy / denom)
        curveX[k] = tip > 0 ? half * aspect * Math.pow(u, 0.72) : 0
        curveY[k] = yy
      }

      const RND = 0.25
      let idx = 0
      for (let yi = 0; yi < H; yi++) {
        const py = (yi + 0.5) / H
        const insideX = tip > 0 && py < tip ? half * aspect * Math.pow(Math.max(0, 1 - py / denom), 0.72) : -1
        for (let xi = 0; xi < W; xi++) {
          const px = Math.abs((xi + 0.5) / W - 0.5 - centerShift) * aspect
          let minD2 = 1e9
          for (let k = 0; k < NSEG - 1; k++) {
            const ax = curveX[k]
            const ay = curveY[k]
            const bx = curveX[k + 1]
            const by = curveY[k + 1]
            const vx = bx - ax
            const vy = by - ay
            const len2 = vx * vx + vy * vy
            const proj = len2 > 1e-8 ? clamp(((px - ax) * vx + (py - ay) * vy) / len2) : 0
            const dx = px - (ax + vx * proj)
            const dy = py - (ay + vy * proj)
            const d2 = dx * dx + dy * dy
            if (d2 < minD2) minD2 = d2
          }
          let d = Math.sqrt(minD2)
          if (py < tip && px < insideX) d = -d
          const sd = d - RND
          const g = 1 - smoothstep((sd + soft) / (2 * soft))

          let r: number
          let gr: number
          let bl: number
          if (g < 0.38) {
            const k = smoothstep(g / 0.38)
            r = mix(BOWL_OUT[0], BOWL_RIM[0], k)
            gr = mix(BOWL_OUT[1], BOWL_RIM[1], k)
            bl = mix(BOWL_OUT[2], BOWL_RIM[2], k)
          } else {
            const k = smoothstep((g - 0.38) / 0.62)
            r = mix(BOWL_RIM[0], BOWL_CORE[0], k)
            gr = mix(BOWL_RIM[1], BOWL_CORE[1], k)
            bl = mix(BOWL_RIM[2], BOWL_CORE[2], k)
          }

          data[idx++] = r
          data[idx++] = gr
          data[idx++] = bl
          data[idx++] = 255
        }
      }
      ctx.putImageData(imgData, 0, 0)
    }

    let rafId = 0
    let firstFrame = true

    const loop = (now: number) => {
      if (firstFrame) {
        firstFrame = false
        setReady(true)
        onScroll()
      }
      const elapsed = (now - t0) / 1000

      // Hero headline letter reveal (0 -> 1 over 1.25s)
      if (elapsed <= 1.35) {
        paint(c1, clamp(elapsed / 1.25), 0.35, INK_FINAL, REVEAL_ACCENT, GHOST_WHITE, INK_HL)
      }

      // Intro bowl bloom (0.25s delay, 1.05s duration)
      if (inIntro) {
        if (elapsed < 0.25) {
          cur.tip = -0.3
          cur.half = 0.3
          cur.soft = 0.1
        } else if (elapsed < 1.3) {
          const k = smoothstep((elapsed - 0.25) / 1.05)
          const qNow = sampleScroll(window.scrollY / (window.innerHeight || 1))
          cur.tip = mix(-0.3, qNow.tip, k)
          cur.half = mix(0.3, qNow.half, k)
          cur.soft = mix(0.1, qNow.soft, k)
        } else {
          inIntro = false
        }
      } else {
        cur.tip += (tgt.tip - cur.tip) * 0.12
        cur.half += (tgt.half - cur.half) * 0.12
        cur.soft += (tgt.soft - cur.soft) * 0.12
      }

      drawBowl(now)
      rafId = requestAnimationFrame(loop)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    rafId = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('pointermove', onPointerMove)
      h1.innerHTML = origH1
      stmt.innerHTML = origStmt
      h2.innerHTML = origH2
    }
  }, [])

  const logoSrc = `${import.meta.env.BASE_URL}aileen-logo.png`
  const splitArtSrc = `${import.meta.env.BASE_URL}aileen-split-art.webp`

  return (
    <div className={`lp-page${ready ? ' ready' : ''}`}>
      {/* Fixed 96x60 bowl-glow atmospheric canvas */}
      <div className="lp-atmo">
        <canvas ref={canvasRef} width={96} height={60} />
      </div>

      {/* Floating pill navbar */}
      <header className="lp-nav" id="lp-nav" ref={navRef}>
        <a
          href="#lp-hero"
          className="lp-brand"
          onClick={(e) => {
            e.preventDefault()
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        >
          <img src={logoSrc} alt="ร้านไอลีนเครื่องเขียน" className="lp-brand-logo" />
          <span>ร้านไอลีนเครื่องเขียน</span>
        </a>

        <nav className="lp-links" aria-label="เมนูหลัก">
          <button type="button" onClick={() => scrollToId('lp-hero')}>ภาพรวม</button>
          <button type="button" onClick={() => scrollToId('lp-statement')}>ความสามารถ</button>
          <button type="button" onClick={() => scrollToId('lp-split')}>จุดเด่นระบบ</button>
          <Link to="/guide">วิธีใช้งาน</Link>
          <Link to="/trial">งบทดลอง</Link>
        </nav>

        <div className="lp-nav-right">
          <button type="button" className="lp-login" onClick={openSampleDashboard}>
            โหลดตัวอย่าง
          </button>
          <div className="lp-navcta">
            <button type="button" className="lp-btn" onClick={() => navigate('/dashboard')}>
              <span className="lp-lbl">เข้าสู่แดชบอร์ด</span>
              <ChevronDot />
            </button>
          </div>
        </div>
        <div className="lp-progress" aria-hidden="true">
          <div className="lp-progress-bar" ref={progressRef} />
        </div>
      </header>

      <main className="lp-main">
        {/* Scene 1: Hero */}
        <section className="lp-hero" id="lp-hero">
          <div className="lp-hero-layer" ref={heroLayerRef}>
            <h1 className="lp-h1" id="lp-h1" ref={h1Ref}>
              พบกับ <span className="hl">ไอลีน</span> ระบบบัญชี
              <br />
              สมุดรายวันเฉพาะครบ 5 เล่ม
            </h1>

            <p className="lp-trust lp-fade-up" style={{ ['--d' as string]: '1.15s' }}>
              งานรายวิชา AC101 การบัญชีเบื้องต้น · จัดทำโดยกลุ่มที่ 4 A1 · ร้านไอลีนเครื่องเขียน (ข้อมูลสมมติ)
            </p>

            <div className="lp-hero-cta lp-fade-up" style={{ ['--d' as string]: '1.3s' }}>
              <div className="lp-cta-row">
                <button type="button" className="lp-btn lg" onClick={() => navigate('/dashboard')}>
                  เข้าสู่แดชบอร์ด
                  <ChevronDot />
                </button>
                <button type="button" className="lp-sample-link" onClick={openSampleDashboard}>
                  โหลดตัวอย่าง 20 รายการ →
                </button>
              </div>
              <div className="lp-sample-hint">
                สำหรับผู้ตรวจ: กดปุ่มโหลดตัวอย่างเพื่อดูรายการค้า หรือเข้าสู่แดชบอร์ดได้ทันที
              </div>
            </div>

            <div className="lp-logos" aria-label="โมดูลหลักของระบบ">
              {MODULES.map((m) => (
                <Link
                  key={m.title}
                  to={m.to}
                  className="lp-logo-cell lp-fade-up"
                  style={{ ['--d' as string]: m.delay }}
                >
                  {m.icon}
                  <span>{m.title}</span>
                  <span className="lp-logo-sub">{m.sub}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="lp-scroll-cue lp-fade-up" ref={scrollCueRef} style={{ ['--d' as string]: '1.75s' }}>
            <span className="lp-scroll-cue-dot" />
            <span>เลื่อนลงเพื่อสำรวจ</span>
          </div>
        </section>

        {/* Scene 2: Pinned Statement */}
        <section className="lp-statement" id="lp-statement">
          <div className="lp-pin">
            <p className="lp-stmt" id="lp-stmt" ref={stmtRef}>
              <span className="hl">ไอลีน</span> คือระบบบัญชีสมุดรายวันเฉพาะ{' '}
              <br /> ที่บันทึกซื้อ ขาย รับเงิน จ่ายเงิน และทั่วไป{' '}
              <br /> ผ่านรายการไปแยกประเภททั่วไปและบัญชีย่อย{' '}
              <br /> พร้อมออกงบทดลองและตรวจสมดุลให้อัตโนมัติ
            </p>
            <div className="lp-stmt-chips" ref={stmtChipsRef}>
              <span className="lp-stmt-chip"><i /> 01 · สมุดรายวัน 5 เล่ม</span>
              <span className="lp-stmt-chip"><i /> 02 · ผ่านรายการอัตโนมัติ</span>
              <span className="lp-stmt-chip"><i /> 03 · งบทดลองสมดุล 254,060</span>
            </div>
          </div>
        </section>

        {/* Scene 3: Dark Split */}
        <section className="lp-split" id="lp-split" ref={splitRef}>
          <div className="lp-split-l">
            <h2 className="lp-h2" id="lp-h2" ref={h2Ref}>
              ระบบบัญชีที่ทำงาน
              <br />
              ตรงตามตำราและตรวจสอบได้
            </h2>

            <div className="lp-row" id="lp-row" ref={rowRef}>
              <div>
                <h3>ร้านไอลีนเครื่องเขียน</h3>
                <div className="lp-row-meta">
                  ระบบสินค้าคงเหลือแบบสิ้นงวด
                  <br />
                  ไม่มีภาษีมูลค่าเพิ่ม · ข้อมูลสมมติ 100%
                </div>
              </div>
              <p>
                <strong>บันทึกง่าย. ผ่านรายการทันที. งบทดลองสมดุลทุกครั้ง.</strong>{' '}
                ครบทั้งสมุดรายวัน 5 เล่ม บัญชีแยกประเภทแบบตัว T และ 3 ช่อง
                บัญชีย่อยลูกหนี้–เจ้าหนี้พร้อมเทียบบัญชีคุม โหมดทดสอบรายการผิด
                รองรับธีมสว่าง/มืด และส่งออกพิมพ์ A4 / Excel ได้ครบในที่เดียว
              </p>
            </div>

            <div className="lp-split-actions" ref={actionsRef}>
              <button type="button" className="lp-btn light" onClick={() => navigate('/dashboard')}>
                เปิดหน้าแดชบอร์ด
                <ChevronDot />
              </button>
              <button type="button" className="lp-split-secondary" onClick={openSampleDashboard}>
                กดปุ่มโหลดตัวอย่างเพื่อดูรายการค้า →
              </button>
            </div>

            <div className="lp-credit" ref={creditRef}>
              <div className="lp-credit-title">จัดทำโดยกลุ่มที่ 4 A1 · รายวิชา AC101 การบัญชีเบื้องต้น</div>
              <div className="lp-credit-members">
                <span>
                  นายเตชินท์ จันทร์ชูวงษ์ <code className="lp-credit-id">2610211100016</code>
                </span>
                <span>
                  นายวิวิธชัย สินสอน <code className="lp-credit-id">2610211100003</code>
                </span>
              </div>
            </div>
          </div>

          <div className="lp-split-r">
            <img
              ref={artRef}
              src={splitArtSrc}
              alt="ภาพถ่ายสตูดิโอโต๊ะเครื่องเขียนและสมุดบัญชีร้านไอลีนเครื่องเขียน"
            />
          </div>
        </section>
      </main>
    </div>
  )
}
