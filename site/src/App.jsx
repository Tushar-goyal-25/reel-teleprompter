import {useEffect, useState} from 'react';
import BlurText from './bits/BlurText.jsx';
import RotatingText from './bits/RotatingText.jsx';
import SplitText from './bits/SplitText.jsx';
import ScrollReveal from './bits/ScrollReveal.jsx';
import CountUp from './bits/CountUp.jsx';
import TiltedCard from './bits/TiltedCard.jsx';
import SpotlightCard from './bits/SpotlightCard.jsx';
import Magnet from './bits/Magnet.jsx';
import AnimatedContent from './bits/AnimatedContent.jsx';
import FadeContent from './bits/FadeContent.jsx';
import Noise from './bits/Noise.jsx';
import GradualBlur from './bits/GradualBlur.jsx';

function useDark() {
  const q = '(prefers-color-scheme: dark)';
  const [dark, setDark] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q), on = e => setDark(e.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return dark;
}

// Mounts its children after a delay, holding their space until then.
function Later({ms, children, hold}) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), ms); return () => clearTimeout(t); }, [ms]);
  return on ? children : hold;
}

const Icon = ({id}) => <svg className="ic" aria-hidden="true"><use href={`#f-${id}`} /></svg>;

function Wordmark({height = 26}) {
  return (
    <picture>
      <source srcSet="/brand/wordmark-light.svg" media="(prefers-color-scheme: dark)" />
      <img src="/brand/wordmark.svg" alt="Lensline" height={height} width={Math.round(height * 132 / 28)} />
    </picture>
  );
}

const Cta = ({children = 'Open Lensline'}) => (
  <Magnet padding={70} magnetStrength={5}>
    <a className="btn ink lg" href="/app">{children}</a>
  </Magnet>
);

const STEPS = [
  ['editor', 'Writing a script in the editor', 'Write', 'Paste your script or type it in. It saves on your phone as you go.'],
  ['camera-grid', 'The camera with grid and Reels safe zone turned on', 'Frame', 'The preview is the exact 9:16 frame you get. Add a grid or the Reels safe zone.'],
  ['review', 'Reviewing a take with thumbnails of earlier takes', 'Record', 'Read the bright line, keep the takes you like, and save straight to Photos.']
];

const FEATURES = [
  ['modes', 'Three ways to read', 'Scroll at your pace, Voice that follows your words, or Phrases, a few big words at a time. All of them wait when you stop talking.'],
  ['live', 'Adjust mid-take', 'Pause, drag to go back, and change speed or text size without stopping the recording.'],
  ['frame', 'What you see is what you get', 'The preview is the true 9:16 frame of your video, with pinch zoom and 0.5× on phones that have an ultra-wide.'],
  ['light', 'Light and framing', 'A screen-edge ring light for dim rooms, a thirds grid, a Reels safe zone and a mic meter that warns you about silence.'],
  ['takes', 'Takes, not do-overs', 'Record as many takes as you need, flip between them, and save or share the one you like.'],
  ['keys', 'Desk setups too', 'Keyboard shortcuts, Bluetooth page turners, and mirrored text for glass teleprompter rigs.']
];

export default function App() {
  const dark = useDark();
  const spot = {theme: dark ? 'dark' : 'light', style: {'--spotlight-card-surface': 'var(--surface)', '--spotlight-card-border': 'var(--line)'}};

  return (
    <>
      <svg className="sprite" aria-hidden="true" focusable="false">
        <symbol id="f-modes" viewBox="0 0 24 24"><path d="M4 6h16M7 11h10M9 16h6" /></symbol>
        <symbol id="f-live" viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></symbol>
        <symbol id="f-frame" viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M3 8V5a2 2 0 0 1 2-2M21 8V5a2 2 0 0 0-2-2M3 16v3a2 2 0 0 0 2 2M21 16v3a2 2 0 0 1-2 2" /></symbol>
        <symbol id="f-light" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /></symbol>
        <symbol id="f-takes" viewBox="0 0 24 24"><rect x="4" y="6" width="11" height="14" rx="2" /><path d="M9 3h9a2 2 0 0 1 2 2v12" /></symbol>
        <symbol id="f-keys" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2.5" /><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8" /></symbol>
      </svg>

      <header className="nav">
        <a href="/" className="brand" aria-label="Lensline home"><Wordmark /></a>
        <nav><a href="#how" className="nl">How it works</a><a href="#features" className="nl">Features</a><a className="btn ink sm" href="/app">Open the app</a></nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <i />Teleprompter for
              <RotatingText texts={['Reels', 'Shorts', 'TikTok', 'YouTube']} mainClassName="rot" splitBy="characters"
                staggerDuration={0.02} staggerFrom="last" rotationInterval={2400} />
            </p>
            <h1>
              <BlurText as="span" className="line" text="Read your script." animateBy="words" delay={110} />
              <Later ms={380} hold={<span className="line hold">Keep eye contact.</span>}>
                <BlurText as="span" className="line" text="Keep eye contact." animateBy="words" delay={110} />
              </Later>
            </h1>
            <FadeContent blur delay={0.5} duration={0.9}>
              <p className="lede">Lensline puts your words in a narrow column right under the camera, so your eyes barely move. Viewers see you talking to them, not reading.</p>
              <div className="cta"><Cta /><a className="btn line lg" href="#how">How it works</a></div>
              <ul className="facts"><li>Free</li><li>Safari and Chrome</li><li>Nothing to install</li><li>Scripts stay on your device</li></ul>
            </FadeContent>
          </div>

          <div className="hero-art">
            <TiltedCard containerWidth="var(--phone-w)" containerHeight="var(--phone-h)" imageWidth="var(--phone-w)" imageHeight="var(--phone-h)"
              radius={52} rotateAmplitude={7} scaleOnHover={1.02} glare={0.18} shadow={0.35} gyroscope={false}
              showTooltip={false} flipOnClick={false} altText="The Lensline camera screen"
              displayOverlayContent overlayDepth={60}
              overlayContent={<>
                <div className="float f1"><i className="live-dot" /><div><b>Voice follow</b><span>Waits when you pause</span></div></div>
                <div className="float f2"><div><b><CountUp from={100} to={140} duration={1.6} delay={0.8} /> wpm</b><span>Change pace mid-take</span></div></div>
              </>}>
              <div className="phone"><img src="/shots/camera.jpg" alt="The Lensline camera screen. The script sits in a panel right under the lens, with the current line in bold." width="390" height="844" /></div>
            </TiltedCard>
          </div>
        </section>

        <section id="why" className="why">
          <div className="sec-head">
            <p className="eyebrow">Why it works</p>
            <SplitText tag="h2" className="h2" text="Your eyes stay where the lens is" splitType="words" textAlign="left" delay={45} duration={0.9} />
            <ScrollReveal containerClassName="reveal" textClassName="reveal-text" baseOpacity={0.18} baseRotation={0} blurStrength={3}
              wordAnimationEnd="center center">
              With wide lines halfway down the screen, your eyes sweep side to side and drift down. On camera, that looks like reading. Lensline keeps a few words at a time right under the lens.
            </ScrollReveal>
          </div>
          <div className="compare">
            <AnimatedContent distance={60} duration={0.9}>
              <SpotlightCard className="cmp" {...spot}>
                <div className="mock bad" aria-hidden="true"><i className="lens" /><div className="lines"><i /><i /><i /><i /><i /></div><i className="gaze" /></div>
                <p className="cap"><b>A typical prompter</b>Long lines in the middle of the screen. Your gaze drops and scans.</p>
              </SpotlightCard>
            </AnimatedContent>
            <AnimatedContent distance={60} duration={0.9} delay={0.12}>
              <SpotlightCard className="cmp" {...spot}>
                <div className="mock good" aria-hidden="true"><i className="lens" /><div className="lines"><i /><i /><i /></div><i className="gaze" /></div>
                <p className="cap"><b>Lensline</b>One short, bright line just below the camera. Your gaze barely moves.</p>
              </SpotlightCard>
            </AnimatedContent>
          </div>
        </section>

        <section id="how" className="flow">
          <div className="sec-head">
            <p className="eyebrow">How it works</p>
            <SplitText tag="h2" className="h2" text="Write it, frame it, say it" splitType="words" textAlign="left" delay={45} duration={0.9} />
          </div>
          <ol className="steps">
            {STEPS.map(([shot, alt, title, text], i) => (
              <li key={shot}>
                <AnimatedContent distance={80} duration={1} delay={i * 0.12}>
                  <div className="phone sm"><img src={`/shots/${shot}.jpg`} alt={alt} width="390" height="844" loading="lazy" /></div>
                  <h3><span>{i + 1}</span>{title}</h3>
                  <p>{text}</p>
                </AnimatedContent>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className="features">
          <div className="sec-head">
            <p className="eyebrow">Features</p>
            <SplitText tag="h2" className="h2" text="Made for talking to camera" splitType="words" textAlign="left" delay={45} duration={0.9} />
          </div>
          <div className="fgrid">
            {FEATURES.map(([icon, title, text], i) => (
              <AnimatedContent key={icon} distance={50} duration={0.8} delay={(i % 3) * 0.08}>
                <SpotlightCard className="feat" {...spot}>
                  <Icon id={icon} />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </SpotlightCard>
              </AnimatedContent>
            ))}
          </div>
        </section>

        <section className="final">
          <Noise opacity={0.08} fps={12} />
          <img src="/icon.svg" alt="" width="64" height="64" />
          <SplitText tag="h2" className="h2" text="Try it on your next video" splitType="words" textAlign="center" delay={45} duration={0.9} />
          <p>Works best on a phone. Add it to your home screen and it opens like an app.</p>
          <Cta />
        </section>
      </main>

      <footer className="foot">
        <Wordmark height={21} />
        <p>Your scripts are stored in your browser and never uploaded.</p>
      </footer>
      <GradualBlur target="page" position="bottom" height="2.5rem" strength={1} layers={5} zIndex={5} />
    </>
  );
}
