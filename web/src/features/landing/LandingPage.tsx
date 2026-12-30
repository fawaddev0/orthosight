import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowDown, ArrowUp, ArrowUpRight, Menu, Plus, X } from 'lucide-react'
import { gsap } from 'gsap'
import { JointExplorer } from './JointExplorer'
import { LandingIntro, type IntroPhase } from './LandingIntro'
import { LandingCursor } from './LandingCursor'
import { ParticleWordmark } from './ParticleWordmark'
import { MotionPreview } from './MotionPreview'
import { HowItWorks } from './HowItWorks'
import './landing.css'

const sections = [
  ['body-areas', 'Body areas'],
  ['how-it-works', 'How it works'],
  ['contact', 'Contact'],
  ['faq', 'FAQ'],
]

const questions = [
  ['Which body areas can I assess?', 'You can assess your shoulder, elbow or wrist today. Neck and upper back assessments are coming soon. You can already explore all five areas in the condition map.'],
  ['What do the lines on the map mean?', 'Each line connects a body area to one example of a condition that can affect it. The map shows five examples per area. Your own assessment uses the answers you give.'],
  ['Do I need a camera?', 'You can complete the assessment without a camera. The optional motion tracker uses your device’s camera during supported workouts, such as the crossover arm stretch.'],
  ['Can I pick up where I left off?', 'Yes. Sign in on the same device and browser to resume a saved assessment. Exercises you save to your dashboard are available when you log in to your account.'],
  ['Does OrthoSight replace a physiotherapist?', 'No. OrthoSight provides educational guidance. A qualified healthcare professional can examine you, provide a diagnosis, and help decide which exercises are appropriate for you.'],
]

function Logo({ navbar = false }: { navbar?: boolean }) {
  return <a className="os-logo" href="#overview" aria-label="OrthoSight home">
    <img width="44" height="44" src={navbar ? '/landing/orthosight-logo.jpeg' : '/landing/mark.svg'} alt="" />
    <span>ortho<em>sight</em></span>
  </a>
}

function Kicker({ children }: { children: string }) {
  return <p className="os-kicker">
    <svg aria-hidden="true" width="32" height="22" viewBox="0 0 32 22" fill="none">
      <path d="M1 11h6l3.5-8.5L16 20l5.5-15 3 6H31" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    {children}
  </p>
}

function useReveals() {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = root.current
    if (!element || !window.matchMedia || !window.IntersectionObserver) return
    const motion = gsap.matchMedia()
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      const targets = element.querySelectorAll('[data-reveal]')
      gsap.set(targets, { y: 44, opacity: 0 })
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          observer.unobserve(entry.target)
          gsap.to(entry.target, { y: 0, opacity: 1, duration: .9, ease: 'power3.out', clearProps: 'opacity,transform' })
        }
      }, { rootMargin: '0px 0px -4%' })
      targets.forEach(target => observer.observe(target))
      return () => {
        observer.disconnect()
        gsap.killTweensOf(targets)
      }
    })
    return () => motion.revert()
  }, [])
  return root
}

type AuthPath = '/login' | '/signup'
type LandingProps = { onNavigate: (path: AuthPath) => void }

export function LandingPage({ onNavigate }: LandingProps) {
  const root = useReveals()
  const [intro, setIntro] = useState<IntroPhase>(() =>
    document.getElementById('root')?.hasAttribute('data-intro') ? 'loading' : 'ready')
  const [menuOpen, setMenuOpen] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const menuToggle = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (menuOpen) menu.current?.querySelector('a')?.focus({ preventScroll: true })
  }, [menuOpen])

  useEffect(() => {
    if (demoOpen) dialog.current?.showModal()
  }, [demoOpen])

  function goToAccount(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(event.currentTarget.pathname === '/login' ? '/login' : '/signup')
  }

  const start = <a href="/signup" className="os-button os-start" onClick={goToAccount}>Start assessment <ArrowUpRight aria-hidden /></a>
  const header = (
      <header className="os-bar" onKeyDown={event => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          menuToggle.current?.focus()
        }
      }} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false)
      }}>
        <Logo navbar />
        <div className="os-account">
          <a className="os-button" href="/signup" onClick={goToAccount}>Get Started <ArrowUpRight aria-hidden /></a>
          <button type="button" ref={menuToggle} className="os-toggle" aria-label="Menu" aria-expanded={menuOpen}
            aria-controls="landing-menu" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />} Menu
          </button>
          <nav ref={menu} id="landing-menu" hidden={!menuOpen} className="os-links" aria-label="Page navigation">
            {sections.map(([id, label]) =>
              <a key={id} href={'#' + id} onClick={() => setMenuOpen(false)}>
                {label}<ArrowUpRight size={17} aria-hidden />
              </a>
            )}
          </nav>
        </div>
      </header>
  )

  return (
    <div ref={root} className="os-page" id="overview" data-intro-phase={intro}>
      {intro !== 'ready' && <LandingIntro onPhase={setIntro} />}
      <main inert={intro !== 'ready'}>
        <JointExplorer ready={intro === 'ready'}>
          <section className="os-hero" aria-labelledby="landing-title">
            {header}
            <div className="os-intro">
              <h1 id="landing-title" aria-label="Move better. Feel better.">
                <span><span>Move</span>{' '}<span>better.</span></span>{' '}
                <span><span>Feel</span>{' '}<span>better.</span></span>
              </h1>
            </div>
            <a className="os-scroll" href="#body-areas">
              <span className="os-scroll-label">Scroll to explore</span>
              <span className="os-scroll-icon"><ArrowDown size={19} aria-hidden /></span>
            </a>
          </section>
        </JointExplorer>

        <HowItWorks onDemo={() => setDemoOpen(true)} />

        <section id="contact" aria-label="Contact" className="os-contact">
          <a href="mailto:hello@orthosight.example" aria-label="Contact OrthoSight at hello@orthosight.example">
            {[0, 1, 2, 3].map(i => <span aria-hidden="true" key={i}>
              Get in touch <ArrowUpRight /> hello@orthosight.example <ArrowUpRight />
            </span>)}
          </a>
        </section>

        <section className="os-faq os-section" id="faq">
          <div data-reveal="">
            <Kicker>FAQ</Kicker>
            <h2>Common<br />questions<em>.</em></h2>
          </div>
          <div className="os-questions" data-reveal="">
            {questions.map(([question, answer]) => (
              <details key={question} name="landing-faq">
                <summary>{question}<Plus aria-hidden /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="os-footer" inert={intro !== 'ready'}>
        <div className="os-footer-head"><Logo />{start}</div>
        <ParticleWordmark />
        <div className="os-footer-base"><span>Physiotherapy monitoring</span><a className="os-top" href="#overview">Back to top <ArrowUp size={18} aria-hidden /></a></div>
      </footer>

      {!demoOpen && <LandingCursor />}
      {demoOpen && <dialog ref={dialog} className="os-demo" aria-label="Motion tracking demo"
        onClose={() => setDemoOpen(false)} onClick={event => {
          if (event.target === event.currentTarget) dialog.current?.close()
        }}>
        <MotionPreview onClose={() => dialog.current?.close()} />
        <LandingCursor />
      </dialog>}
    </div>
  )
}
