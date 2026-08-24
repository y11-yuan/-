'use client';

import { useEffect, useState } from 'react';

const projects = [
  { no: '01', title: 'Silent Objects', type: 'Art Direction · 2026', className: 'art-one' },
  { no: '02', title: 'A Place to Pause', type: 'Digital Experience · 2025', className: 'art-two' },
  { no: '03', title: 'Field Notes', type: 'Identity · Editorial · 2025', className: 'art-three' },
];

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [time, setTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => setTime(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Shanghai' }).format(new Date()));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const startedAt = performance.now();
    const duration = 2300;
    let frame = 0;

    const tick = (now: number) => {
      const elapsed = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setProgress(Math.round(eased * 100));
      if (elapsed < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    const finish = window.setTimeout(() => setLoading(false), duration + 650);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(finish);
    };
  }, []);

  return (
    <main className={loading ? 'is-loading' : 'is-ready'}>
      <div className={`preloader ${loading ? '' : 'preloader--leaving'}`} aria-hidden={!loading} aria-label="Loading website" aria-live="polite">
        <div className="preloader-halo" aria-hidden="true" />
        <div className="preloader-intro">
          <p>YOUR NAME</p>
          <span>ODD INTERNET AESTHETICS</span>
        </div>
        <div className="preloader-console">
          <p className="console-domain">YOURNAME.SPACE</p>
          <div className="preloader-track"><i style={{ transform: `scaleX(${progress / 100})` }} /></div>
          <div className="console-meta">
            <p>LOADING PORTFOLIO.EXE</p>
            <p>{String(progress).padStart(3, '0')}%</p>
          </div>
          <span className="console-cursor">_</span>
        </div>
        <div className="preloader-credit">
          <p>© 2026 YOUR NAME</p>
          <span>PRESS ANY KEY TO SKIP...</span>
        </div>
      </div>
      <header className="topbar">
        <a className="wordmark" href="#top" aria-label="Back to top">YOUR NAME<span>®</span></a>
        <p className="availability"><i /> Available for selected projects</p>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}>MENU <span>{menuOpen ? '×' : '+'}</span></button>
      </header>
      <nav className={`menu ${menuOpen ? 'is-open' : ''}`} aria-hidden={!menuOpen}>
        <button className="menu-close" onClick={() => setMenuOpen(false)}>Close ×</button>
        {['Selected work', 'About', 'Contact'].map((item, i) => <a key={item} href={`#${item.split(' ')[0].toLowerCase()}`} onClick={() => setMenuOpen(false)}><small>0{i + 1}</small>{item}</a>)}
      </nav>
      <section className="hero" id="top">
        <p className="eyebrow reveal">Independent creative · Shanghai / Worldwide</p>
        <h1 className="hero-title reveal"><span>Ideas shaped</span><span>with <em>clarity.</em></span></h1>
        <div className="hero-footer reveal"><p>I build thoughtful identities and digital experiences for people creating meaningful change.</p><a href="#selected">Explore work <span>↓</span></a></div>
        <div className="orbit" aria-hidden="true"><span>FORM</span><b>×</b><span>FEELING</span></div>
      </section>
      <section className="manifesto" id="about">
        <p className="section-label">( 01 — Approach )</p>
        <p className="manifesto-copy">I work where <i>strategy</i>, culture and craft meet — turning complex ideas into experiences that feel <i>simple, human</i> and alive.</p>
      </section>
      <section className="work" id="selected">
        <div className="section-heading"><p>( 02 — Selected work )</p><p>2024—2026</p></div>
        {projects.map((project) => <article className="project" key={project.no} tabIndex={0}><div className={`project-art ${project.className}`}><span>{project.no}</span><div className="art-mark" /></div><div className="project-meta"><p>{project.title}</p><p>{project.type}</p><span>View project ↗</span></div></article>)}
      </section>
      <section className="about-detail">
        <div><p className="section-label">( 03 — About )</p><h2>Small studio.<br />Big attention.</h2></div>
        <div className="about-copy"><p>I’m an independent designer and creative partner. I help founders, teams and cultural projects find a distinct voice — and turn it into something people can see, use and remember.</p><p>This is temporary copy. Your story, portrait, services and experience will take its place.</p><a href="mailto:hello@example.com">More about me ↗</a></div>
      </section>
      <footer id="contact">
        <p className="section-label">Have something in mind?</p><a className="contact-link" href="mailto:hello@example.com">Let’s make it real <span>↗</span></a>
        <div className="footer-row"><p>© 2026 YOUR NAME</p><p>SHANGHAI {time} CST</p><div><a href="#">Instagram</a><a href="#">LinkedIn</a></div></div>
      </footer>
    </main>
  );
}
