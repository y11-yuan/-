'use client';

import { useEffect, useRef, useState } from 'react';

type AppId = 'welcome' | 'about' | 'work' | 'notes' | 'contact' | 'settings';

const apps: { id: AppId; label: string; icon: string }[] = [
  { id: 'welcome', label: '欢迎', icon: '▤' },
  { id: 'about', label: '关于我', icon: '☺' },
  { id: 'work', label: '作品集', icon: '▣' },
  { id: 'notes', label: '留言', icon: '✎' },
  { id: 'contact', label: '联系我', icon: '✉' },
  { id: 'settings', label: '桌面设置', icon: '⚙' },
];

const titles: Record<AppId, string> = {
  welcome: '欢迎来到我的桌面', about: '关于我.txt', work: '作品集 / Portfolio',
  notes: '访客留言', contact: '联系我.exe', settings: '桌面设置',
};

export default function Home() {
  const [active, setActive] = useState<AppId | null>('welcome');
  const [time, setTime] = useState('');
  const [appearance, setAppearance] = useState<'day' | 'night'>('night');
  const [wallpaper, setWallpaper] = useState<'island' | 'beach' | 'city'>('island');
  const [startOpen, setStartOpen] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState<AppId | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [started, setStarted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [messageGateOpen, setMessageGateOpen] = useState(false);
  const [messageLoginOpen, setMessageLoginOpen] = useState(false);
  const [managerPassword, setManagerPassword] = useState('');
  const [loginStatus, setLoginStatus] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const successAudio = useRef<HTMLAudioElement | null>(null);
  const singleClickAudio = useRef<HTMLAudioElement | null>(null);
  const doubleClickAudio = useRef<HTMLAudioElement | null>(null);
  const clickTimer = useRef<number | null>(null);
  const lastWindowControl = useRef<{ name: string; at: number }>({ name: '', at: 0 });

  useEffect(() => {
    const update = () => setTime(new Intl.DateTimeFormat('zh-CN', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Shanghai' }).format(new Date()));
    update(); const id = window.setInterval(update, 30000); return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!started) return;
    const startedAt = performance.now();
    const duration = 2300;
    let frame = 0;
    const tick = (now: number) => {
      const elapsed = Math.min((now - startedAt) / duration, 1);
      setProgress(Math.round((1 - Math.pow(1 - elapsed, 3)) * 100));
      if (elapsed < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const finish = window.setTimeout(() => setLoading(false), duration + 650);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(finish); };
  }, [started]);

  useEffect(() => {
    if (loading || !started || !successAudio.current) return;
    successAudio.current.currentTime = 0;
    successAudio.current.volume = 0.42;
    void successAudio.current.play();
  }, [loading, started]);

  useEffect(() => {
    return () => {
      if (clickTimer.current !== null) window.clearTimeout(clickTimer.current);
      singleClickAudio.current = null;
      doubleClickAudio.current = null;
    };
  }, []);

  const playClickAudio = (audio: HTMLAudioElement | null) => {
    if (loading || !started || !audio) return;
    audio.pause();
    audio.currentTime = 0;
    void audio.play().catch(() => undefined);
  };

  const selectDesktopIcon = (id: AppId) => {
    setSelectedIcon(id);
    if (clickTimer.current !== null) window.clearTimeout(clickTimer.current);
    clickTimer.current = window.setTimeout(() => {
      playClickAudio(singleClickAudio.current);
      clickTimer.current = null;
    }, 230);
  };

  const openDesktopIcon = (id: AppId) => {
    if (clickTimer.current !== null) {
      window.clearTimeout(clickTimer.current);
      clickTimer.current = null;
    }
    playClickAudio(doubleClickAudio.current);
    openApp(id);
  };

  const startExperience = () => {
    if (started) return;
    const audio = new Audio('/audio/success-01.wav');
    audio.preload = 'auto'; audio.volume = 0;
    successAudio.current = audio;
    void audio.play().then(() => { audio.pause(); audio.currentTime = 0; audio.volume = 0.42; });
    const single = new Audio('/audio/click-single.wav');
    const double = new Audio('/audio/click-double.wav');
    [single, double].forEach((click) => {
      click.preload = 'auto';
      click.volume = 0;
      void click.play().then(() => {
        click.pause();
        click.currentTime = 0;
        click.volume = 0.18;
      }).catch(() => { click.volume = 0.18; });
    });
    singleClickAudio.current = single;
    doubleClickAudio.current = double;
    setStarted(true);
  };

  const openApp = (id: AppId) => {
    if (id === 'notes') { setMessageGateOpen(true); setMessageLoginOpen(false); setManagerPassword(''); setLoginStatus(''); return; }
    enterApp(id);
  };

  const enterApp = (id: AppId) => {
    setActive(id);
    setMinimized(false);
    setMaximized(false);
    setStartOpen(false);
    setSelectedIcon(null);
  };

  const enterMessagesAsGuest = async () => {
    await fetch('/api/manager/logout', { method: 'POST' }).catch(() => undefined);
    setMessageGateOpen(false); enterApp('notes');
  };

  const loginManager = async (event: React.FormEvent) => {
    event.preventDefault(); setLoggingIn(true); setLoginStatus('');
    try {
      const response = await fetch('/api/manager/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: managerPassword }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '登录失败');
      setMessageGateOpen(false); setManagerPassword(''); enterApp('notes');
    } catch (error) { setLoginStatus(error instanceof Error ? error.message : '登录失败'); }
    finally { setLoggingIn(false); }
  };

  const closeWindow = () => {
    setActive(null);
    setMinimized(false);
    setMaximized(false);
  };

  const runWindowControl = (name: 'close' | 'minimize' | 'maximize', action: () => void) => {
    const now = performance.now();
    if (lastWindowControl.current.name === name && now - lastWindowControl.current.at < 280) return;
    lastWindowControl.current = { name, at: now };
    action();
  };

  return (
    <main className={`desktop theme-${appearance} wallpaper-${wallpaper} ${loading ? 'is-loading' : 'is-ready'}`} onClick={() => { if (startOpen) setStartOpen(false); setSelectedIcon(null); }}>
      <div className={`preloader ${started ? 'preloader--started' : ''} ${loading ? '' : 'preloader--leaving'}`} aria-hidden={!loading} aria-live="polite">
        <div className="preloader-sky" aria-hidden="true"><i /><i /><i /></div>
        <button className="preloader-intro" type="button" onClick={(event) => { event.stopPropagation(); startExperience(); }}>
          <span className="intro-logo">YY.OS</span>
          <strong>启动数字岛屿</strong>
          <small>CLICK TO ENTER</small>
        </button>
        <div className="preloader-console">
          <div className="boot-line"><span>YOURNAME.SPACE</span><b>BOOTING...</b></div>
          <div className="preloader-track"><i style={{ transform: `scaleX(${progress / 100})` }} /></div>
          <div className="console-meta"><span>LOADING CREATIVE_DESKTOP.EXE</span><b>{String(progress).padStart(3, '0')}%</b></div>
          <div className="boot-files"><span>PIXEL_ISLAND.PNG</span><span>PORTFOLIO.DAT</span><span>MEMORIES.LOG</span></div>
        </div>
        <div className="preloader-credit"><span>© 2026 袁玥</span><span>YY.OS VERSION 1.0</span></div>
      </div>
      <header className="system-bar">
        <button className="brand-button" onClick={(e) => { e.stopPropagation(); setStartOpen(!startOpen); }}>▰ <b>YY.OS</b></button>
        <nav><button onClick={() => openApp('work')}>作品</button><button onClick={() => openApp('about')}>关于</button><button onClick={() => openApp('notes')}>留言</button><button onClick={() => openApp('contact')}>联系</button></nav>
        <div className="system-status"><span className="status-dot" /> ONLINE　{time}</div>
      </header>

      {startOpen && <div className="start-menu" onClick={(e) => e.stopPropagation()}>
        <div className="start-profile"><span>YY</span><div><b>袁玥</b><small>CREATIVE DESKTOP</small></div></div>
        {apps.map(app => <button key={app.id} onClick={() => openApp(app.id)}><span>{app.icon}</span>{app.label}</button>)}
        <p>YY.OS v1.0 · 2026</p>
      </div>}

      {messageGateOpen && <div className="message-gate-layer" onMouseDown={() => setMessageGateOpen(false)}><section className="message-gate" onMouseDown={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-label="选择留言身份">
        <div className="message-gate-title"><b>访问访客留言</b><button type="button" onClick={() => setMessageGateOpen(false)}>×</button></div>
        {!messageLoginOpen ? <><p>请选择进入方式</p><div className="message-gate-options"><button type="button" onClick={() => setMessageLoginOpen(true)}><span>◆</span><b>登录</b><small>进入管理者界面</small></button><button type="button" onClick={() => void enterMessagesAsGuest()}><span>☺</span><b>访客</b><small>直接查看与留言</small></button></div></> : <form onSubmit={loginManager}><button className="message-gate-back" type="button" onClick={() => { setMessageLoginOpen(false); setLoginStatus(''); }}>← 返回选择</button><label>管理密码<input type="password" value={managerPassword} onChange={event => setManagerPassword(event.target.value)} autoFocus autoComplete="current-password" /></label>{loginStatus && <p className="message-login-status" role="alert">{loginStatus}</p>}<button className="message-login-submit" type="submit" disabled={loggingIn}>{loggingIn ? '正在验证…' : '登录管理界面'}</button></form>}
      </section></div>}

      <section className="desktop-icons" aria-label="桌面应用">
        {apps.map((app, index) => <button className={`desktop-icon ${selectedIcon === app.id ? 'is-selected' : ''}`} key={app.id} aria-label={`${app.label}，双击打开`} onDoubleClick={(event) => { event.stopPropagation(); openDesktopIcon(app.id); }} onClick={(event) => { event.stopPropagation(); selectDesktopIcon(app.id); }} onKeyDown={(event) => { if (event.key === 'Enter') openApp(app.id); }} style={{ '--i': index } as React.CSSProperties}>
          <span className={`pixel-icon icon-${app.id}`} aria-hidden="true">{app.icon}</span><b>{app.label}</b>
        </button>)}
      </section>

      <div className="desktop-stamp"><small>WELCOME TO</small><strong>MY LITTLE<br />DIGITAL ISLAND</strong><span>EST. 2026</span></div>

      {active && !minimized && <section className={`window ${maximized ? 'is-maximized' : ''}`} role="dialog" aria-label={titles[active]}>
        <div className="window-titlebar"><div className="traffic"><button type="button" className="traffic-close" aria-label="关闭窗口" title="关闭" onClick={(event) => { event.stopPropagation(); runWindowControl('close', closeWindow); }} /><button type="button" className="traffic-minimize" aria-label="最小化窗口" title="最小化" onClick={(event) => { event.stopPropagation(); runWindowControl('minimize', () => setMinimized(true)); }} /><button type="button" className="traffic-maximize" aria-label={maximized ? '还原窗口' : '最大化窗口'} title={maximized ? '还原' : '最大化'} onClick={(event) => { event.stopPropagation(); runWindowControl('maximize', () => setMaximized(value => !value)); }} /></div><b>{titles[active]}</b><span>{maximized ? '▣' : '▧'}</span></div>
        <div className="window-toolbar"><button>←</button><button>→</button><div>yy://desktop/{active}</div><button>☆</button></div>
        <div className="window-content">
          {active === 'welcome' && <Welcome onExplore={() => openApp('work')} />}
          {active === 'about' && <About />}
          {active === 'work' && <Work />}
          {active === 'notes' && <Notes />}
          {active === 'contact' && <Contact />}
          {active === 'settings' && <Settings appearance={appearance} setAppearance={setAppearance} wallpaper={wallpaper} setWallpaper={setWallpaper} />}
        </div>
        <div className="window-status">1 个项目　│　状态：准备好探索</div>
      </section>}

      <footer className="dock" aria-label="快捷启动栏">
        <button className={`start ${active === 'welcome' ? 'running' : ''}`} onClick={(e) => { e.stopPropagation(); if (active === 'welcome' && minimized) setMinimized(false); else setStartOpen(!startOpen); }}><span>▰</span><small>{active === 'welcome' && minimized ? '还原欢迎' : '开始'}</small></button>
        {apps.slice(1).map(app => <button key={app.id} className={active === app.id ? 'running' : ''} onClick={() => active === app.id && minimized ? setMinimized(false) : openApp(app.id)}><span>{app.icon}</span><small>{active === app.id && minimized ? `还原${app.label}` : app.label}</small></button>)}
        <i className="dock-separator" />
        <button onClick={() => active ? setMinimized(true) : undefined}><span>▾</span><small>显示桌面</small></button>
      </footer>
    </main>
  );
}

function Welcome({ onExplore }: { onExplore: () => void }) { return <div className="welcome-app"><div className="welcome-copy"><p className="pixel-kicker">HELLO, WORLD!</p><h1>欢迎来到<br /><em>我的数字岛屿</em></h1><p>这里收藏着我的作品、想法与正在发生的小事。像逛一台旧电脑那样，随意点开看看吧。</p><button className="pixel-button" onClick={onExplore}>打开作品集 →</button></div><div className="pixel-portrait"><div className="sun" /><div className="avatar">YY</div><p>袁玥<br /><span>CREATIVE / DESIGNER</span></p></div></div> }
function About() { return <div className="document-app"><aside><div className="avatar-small">YY</div><b>袁玥</b><small>独立创意工作者</small><hr /><p>📍 Shanghai</p><p>● Available</p></aside><article><p className="pixel-kicker">README.TXT</p><h2>你好，我是<br />袁玥。</h2><p>我在策略、文化与设计的交汇处工作，把复杂的想法变成简单、有人情味且令人记住的体验。</p><div className="skill-list"><span>品牌设计</span><span>数字体验</span><span>艺术指导</span><span>编辑设计</span></div><p className="placeholder-note">这是一段临时介绍，之后会替换成你的真实经历与故事。</p></article></div> }
function Work() { const items=[['01','数字交互作品','ART DIRECTION','coral','/projects/digital-interaction.webp'],['02','AI产品','DIGITAL EXPERIENCE','aqua','/projects/ai-product.webp'],['03','建筑设计作品','IDENTITY / EDITORIAL','purple','/projects/architecture-design.webp']]; return <div className="work-app"><div className="folder-heading"><div><p className="pixel-kicker">SELECTED WORK</p><h2>作品档案</h2></div><span>3 ITEMS</span></div><div className="project-grid">{items.map(x=><button key={x[0]}><div className={`project-thumb ${x[3]}`}><b>{x[0]}</b><img src={x[4]} alt="" /></div><h3>{x[1]}</h3><p>{x[2]} · 2026</p></button>)}</div></div> }
type GuestMessage = { id: number; name: string | null; content: string; createdAt: string };

function Notes() {
  const [messages, setMessages] = useState<GuestMessage[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [mode, setMode] = useState<'anonymous' | 'named'>('anonymous');
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('');
  const [canManage, setCanManage] = useState(false);
  const [draggedMessage, setDraggedMessage] = useState<number | null>(null);
  const [trashActive, setTrashActive] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/messages').then(response => response.ok ? response.json() : Promise.reject()).then(data => {
      if (active && Array.isArray(data.messages)) { setMessages(data.messages); setCanManage(data.canManage === true); }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const submitMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('');
    if (!content.trim()) return setStatus('请写下留言内容');
    if (mode === 'named' && !name.trim()) return setStatus('请填写你的名字');
    setSending(true);
    try {
      const response = await fetch('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, name, content }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '留言发送失败');
      setMessages(current => [data.message, ...current]);
      setContent(''); setName(''); setMode('anonymous'); setComposerOpen(false);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '留言发送失败，请稍后重试');
    } finally { setSending(false); }
  };

  const discardMessage = async (id: number) => {
    const message = messages.find(item => item.id === id);
    if (!message || !window.confirm(`确定要删除${message.name ? `“${message.name}”的` : '这条匿名'}留言吗？`)) return;
    setStatus('');
    try {
      const response = await fetch(`/api/messages?id=${id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '删除失败');
      setMessages(current => current.filter(item => item.id !== id));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '删除失败，请稍后重试');
    } finally { setDraggedMessage(null); setTrashActive(false); }
  };

  const colors = ['yellow', 'pink', 'blue'];
  return <div className="notes-app">
    <button className="message-button" type="button" onClick={() => setComposerOpen(true)}>＋ 写留言</button>
    <div className="note yellow"><b>08.25</b><p>保持好奇。<br />把复杂的事情做得简单，但别让它失去灵魂。</p></div>
    <div className="note pink"><b>NOW PLAYING</b><p>新的个人网站<br />████████░░ 80%</p></div>
    <div className="note blue"><b>INSPIRATION.LOG</b><p>海风、旧电脑、像素游戏、编辑设计、偶然发现的小快乐。</p></div>
    {messages.map((message, index) => <div className={`note guest-note ${colors[index % colors.length]} ${draggedMessage === message.id ? 'is-dragging' : ''}`} key={message.id} draggable={canManage} onDragStart={event => { setDraggedMessage(message.id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(message.id)); }} onDragEnd={() => { setDraggedMessage(null); setTrashActive(false); }} title={canManage ? '拖到垃圾箱可删除' : undefined}><b>{message.name || '匿名访客'} · {new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' }).format(new Date(message.createdAt))}</b><p>{message.content}</p></div>)}
    {canManage && <div className={`pixel-trash ${trashActive ? 'is-active' : ''}`} role="button" tabIndex={0} aria-label="垃圾箱，将留言拖到这里删除" onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setTrashActive(true); }} onDragLeave={() => setTrashActive(false)} onDrop={event => { event.preventDefault(); const id = Number(event.dataTransfer.getData('text/plain') || draggedMessage); if (Number.isInteger(id)) void discardMessage(id); }}><span className="trash-lid" /><span className="trash-body"><i /><i /><i /></span><b>{trashActive ? '松开删除' : '垃圾箱'}</b></div>}
    {!composerOpen && status && <p className="message-wall-status" role="alert">{status}</p>}
    {composerOpen && <div className="message-layer" role="presentation" onMouseDown={() => setComposerOpen(false)}><form className="message-composer" onSubmit={submitMessage} onMouseDown={event => event.stopPropagation()} aria-label="写留言">
      <div className="message-composer-title"><b>新建留言便签</b><button type="button" onClick={() => setComposerOpen(false)} aria-label="关闭留言表单">×</button></div>
      <fieldset><legend>留言方式</legend><label><input type="radio" name="message-mode" checked={mode === 'anonymous'} onChange={() => setMode('anonymous')} /> 匿名</label><label><input type="radio" name="message-mode" checked={mode === 'named'} onChange={() => setMode('named')} /> 实名</label></fieldset>
      {mode === 'named' && <label className="message-field">你的名字<input value={name} onChange={event => setName(event.target.value)} maxLength={24} autoComplete="name" /></label>}
      <label className="message-field">留言内容<textarea value={content} onChange={event => setContent(event.target.value)} maxLength={180} rows={5} autoFocus /></label>
      <div className="message-count">{content.length} / 180</div>
      {status && <p className="message-status" role="alert">{status}</p>}
      <button className="message-submit" type="submit" disabled={sending}>{sending ? '正在贴上便签…' : '贴到留言墙'}</button>
    </form></div>}
  </div>;
}
function Contact() { return <div className="contact-app"><p className="pixel-kicker">NEW MESSAGE</p><h2>一起做点<br />有意思的事。</h2><p>如果你有一个想法、项目，或者只想打个招呼，欢迎来信。</p><a href="mailto:hello@example.com">HELLO@EXAMPLE.COM　↗</a><div className="social-row"><a href="#">INSTAGRAM</a><a href="#">LINKEDIN</a><a href="#">XIAOHONGSHU</a></div></div> }
function Settings({ appearance, setAppearance, wallpaper, setWallpaper }: { appearance: 'day' | 'night'; setAppearance: (value: 'day' | 'night') => void; wallpaper: 'island' | 'beach' | 'city'; setWallpaper: (value: 'island' | 'beach' | 'city') => void }) { const choices = [{ id: 'day' as const, icon: '☀', label: '白天', english: 'DAY' }, { id: 'night' as const, icon: '☾', label: '黑夜', english: 'NIGHT' }]; const wallpapers = [{ id: 'island' as const, label: '像素岛屿' }, { id: 'beach' as const, label: '椰岛沙滩' }, { id: 'city' as const, label: '城市剪影' }]; return <div className="settings-app"><p className="pixel-kicker">APPEARANCE</p><h2>外观选择</h2><div className="appearance-options">{choices.map(choice => <button key={choice.id} className={`${choice.id} ${appearance === choice.id ? 'selected' : ''}`} onClick={() => setAppearance(choice.id)} aria-pressed={appearance === choice.id}><i>{choice.icon}</i><b>{choice.label}</b><small>{choice.english}</small></button>)}</div><div className="setting-row"><span>当前外观</span><b>{appearance === 'night' ? '黑夜' : '白天'}</b></div><div className="setting-row"><span>像素渲染</span><b>已开启</b></div><p className="wallpaper-heading">桌面壁纸</p><div className="wallpaper-options">{wallpapers.map(choice => <button key={choice.id} className={`${choice.id} ${wallpaper === choice.id ? 'selected' : ''}`} onClick={() => setWallpaper(choice.id)} aria-pressed={wallpaper === choice.id}><i /><b>{choice.label}</b></button>)}</div></div> }
