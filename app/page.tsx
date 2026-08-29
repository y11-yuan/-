'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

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
    void audio.play().then(() => { audio.pause(); audio.currentTime = 0; audio.volume = 0.42; }).catch(() => { audio.volume = 0.42; });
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
      const raw = await response.text();
      let data: { error?: string } = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { error: response.ok ? '登录响应无效' : '登录服务暂时不可用' }; }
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
      <div className={`preloader ${started ? 'preloader--started' : ''} ${loading ? '' : 'preloader--leaving'}`} aria-hidden={!loading} aria-live="polite" onPointerDown={(event) => { if (!started) { event.stopPropagation(); startExperience(); } }}>
        <div className="preloader-sky" aria-hidden="true"><i /><i /><i /></div>
        <button className="preloader-intro" type="button" onClick={(event) => { event.stopPropagation(); startExperience(); }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); startExperience(); } }}>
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
          {active === 'about' && <About onOpenContact={() => enterApp('contact')} />}
          {active === 'work' && <Work onOpenAbout={() => enterApp('about')} onOpenContact={() => enterApp('contact')} />}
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

function Welcome({ onExplore }: { onExplore: () => void }) { return <div className="welcome-app"><div className="welcome-copy"><p className="pixel-kicker">HELLO, WORLD!</p><h1>欢迎来到<br /><em>我的数字岛屿</em></h1><p>这里收藏着我的作品、想法与正在发生的小事。像逛一台旧电脑那样，随意点开看看吧。</p><button className="pixel-button" onClick={onExplore}>打开作品集 →</button></div><div className="pixel-portrait"><div className="sun" /><div className="avatar avatar-welcome"><img src="/avatar-waving.gif" alt="袁玥挥手的像素人物头像" /></div><p>袁玥<br /><span>CREATIVE / DESIGNER</span></p></div></div> }
function About({ onOpenContact }: { onOpenContact: () => void }) { return <div className="document-app"><aside><div className="avatar-small avatar-character"><img src="/avatar-waving.gif" alt="袁玥挥手打招呼" /></div><b>袁玥</b><small>独立创意工作者</small><hr /><p>📍 Shanghai</p><p>● Available</p></aside><article><p className="pixel-kicker">README.TXT</p><h2>你好，我是<br />袁玥。</h2><p>一个学过木材、室内和建筑的“三栖”设计师。在大型设计院摸爬滚打了四年多，练就了把天马行空的想法“翻译”成靠谱落地项目的本事。既是能画图的设计师，也是能填坑的项目协调者。我懂材料的脾气，也懂空间的情绪，最爱在理性的结构和感性的美学之间找平衡。</p><h3 className="skill-heading">技能</h3><div className="skill-list"><span>AI产品设计</span><span>数字交互</span><span>建筑设计</span><span>家具设计</span><span>室内设计</span><span>创意生产</span><span>跨专业学习</span></div><button className="pixel-button" type="button" onClick={onOpenContact}>联系我 →</button></article></div> }
function Work({ onOpenAbout, onOpenContact }: { onOpenAbout: () => void; onOpenContact: () => void }) {
  const [computerOpen, setComputerOpen] = useState(false);
  const [archiveType, setArchiveType] = useState('');
  const [projectOpen, setProjectOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState('dakecheng');
  const [imageIndex, setImageIndex] = useState<number | null>(null);
  const items=[['01','数字交互作品','ART DIRECTION','coral','/projects/digital-interaction.webp'],['02','AI产品','DIGITAL EXPERIENCE','aqua','/projects/ai-product.webp'],['03','建筑设计作品','IDENTITY / EDITORIAL','purple','/projects/architecture-design.webp']];
  const folders=[['folder','已建/在建项目'],['folder','未建项目'],['folder','资源'],['person','关于'],['mail','联系方式'],['briefcase','工作经历']];
  const architectureProjects=[
    {id:'dakecheng',folder:'dakecheng',name:'大科城科创大厦提质改造',kicker:'ARCHITECTURE / RENOVATION',meta:[['地点','湖南长沙'],['设计时间','2018–2019'],['竣工时间','2020'],['建筑面积','15,233m²']],sections:[['项目概况','原科创大厦于 2001 年建成并投入使用，总建筑面积 13,198m²，存在配套功能少、墙体墙面剥落等问题。项目更新创业大厦外观，并完善其配套设施。'],['设计原则','在不改变原有主体结构、保持建筑主体体量关系的基础上，以安全且易于装配的手法，对建筑形象进行颠覆性的重塑。'],['设计理念','自然生长：提取山丘的意向与轮廓。新陈代谢：以组装单元建立模块、秩序、活力、可变与弹性。']],images:['01首图 A栋南侧立面镜头缓慢前移.gif.webp','02 A栋南侧立面高清.png.webp','03 缝隙中的直跑楼梯高清.png.webp','04东北角沿街透视高清.png.webp','05建筑改造前高清.png.webp','06建筑改造后高清.png.webp','07科创服务中心沿街主入口高清.png.webp','08斜坡屋顶活动平台高清.png.webp','09沿街立面效果图高清.png.webp','09沿街主立面高清.png.webp','10主入口大厅高清.png.webp','11主入口广场高清.png.webp','12主入口廊道高清.png.webp','13建筑立面生成逻辑.jpg.webp','14总平面图.png.webp','15扩建廊道轴侧.jpg.webp','16效果图02.jpg.webp','17效果图07.jpg.webp','18效果图.jpg.webp','19首层平面图.jpg.webp']},
    {id:'luotian',folder:'luotian',name:'罗田义水半岛城市更新项目',kicker:'URBAN RENEWAL / CULTURE',meta:[['地点','湖北罗田'],['设计时间','2025'],['预计竣工','2027'],['建筑面积','96,457.06m²']],sections:[['项目概况','项目依托独特地形地貌塑造微缩大别山民居肌理，以京剧之源作为精神内核，打造“庙会民俗 + 戏剧文化”的国潮时尚演艺街区。建设内容涵盖商业街区、戏剧演绎戏台、工人文化宫、剧场、餐饮、酒店及文化体验空间。'],['设计理念','通过园林式布局、景观水系、内庭院与沿河景观带，将现代特色商业与自然环境相结合，创造层次丰富、形式多样的整体空间。'],['功能布局','国潮街区、酒吧街区、文化体验区、文化配套区、精品餐饮区和温泉酒店区共同构成复合型城市文化生活目的地。']],images:['01 首图 阁楼.gif.webp','02 岸景.png.webp','03 阁楼夜景.png.webp','04 鸟瞰图.png.webp','05 鸟瞰图.png.webp','06 局部鸟瞰.png.webp','07 局部鸟瞰.png.webp','08 岸景.png.webp','09 街景.png.webp','10总平面图.png.webp','11大剧院和工人体育馆一层平面图.png.webp','12酒吧街一层平面图.png.webp','13 一层平面图.png.webp','14功能分区.png.webp','15 规划结构.png.webp']},
    {id:'yichang-hospital',folder:'yichang-hospital',name:'协和宜昌医院建设项目',kicker:'HEALTHCARE / CAMPUS',meta:[['地点','湖北宜昌'],['设计时间','2024'],['竣工时间','2026'],['建筑面积','121,000m²']],sections:[['项目概况','项目依托宜昌市中心人民医院，由华中科技大学同济医学院附属协和医院输出建设，规划床位 1000 张。新建内容包括核素治疗中心、肿瘤放疗中心、科研教学中心、住院大楼及配套设施。'],['设计理念','方案受宜昌山水城市文化启发，提炼山水元素并与周边生态融合，形成“山庭水院，绿树常青”的整体建筑意向。'],['规划与建筑','主体建筑将用地划分为建筑围合的休憩水院与保留自然景观的山庭；水波立面、森林形态穿孔铝板和“生命之树”入口共同营造高效且富有人文关怀的医疗环境。']],images:['01 首图 沿街效果图.gif.webp','02 沿街立面.jpg.webp','03 鸟瞰图.jpg.webp','04 鸟瞰图.jpg.webp','05 鸟瞰图.jpg.webp','06 鸟瞰图.jpg.webp','07 夜景鸟瞰.jpg.webp','08 效果图.jpg.webp','09 效果图.jpg.webp','10 入口雨棚.jpg.webp','11 室内效果图.jpg.webp','12 室内效果图.jpg.webp','13 室内效果图.jpg.webp','14 总平面图.jpg.webp','15 放疗中心一层平面.png.webp','16 肿瘤治疗中心一层平面.png.webp','17 住院大楼一层平面.png.webp']},
    {id:'anji-fishing-center',folder:'anji-fishing-center',name:'安吉龙山源遗址公园垂钓中心',kicker:'BAMBOO / BUILT WORK',meta:[['地点','浙江安吉'],['设计时间','2019'],['竣工时间','2019'],['建筑面积','164m²']],sections:[['项目概况','建造作品“YU 舍”为第二届全国竹设计建造大赛的落地建造项目。场地位于安吉龙山源遗址公园墓葬群中一处幽静的临水山坡，以竹材塑造集垂钓、休憩与赏景于一体的公园配套建筑。'],['设计理念','“YU 舍”取八卦阴阳鱼的形态栖居于山水林之间，既展现两条鱼相互交融咬合的混沌状态，也隐喻世间万物所具有的双重性。'],['建造与材料','项目采用竹木结构，通过骨架生成、表皮组织与现场制作，将参数化形态转化为可落地建造的空间，并获得第二届全国竹设计建造大赛奖项。']],images:['01 首图.gif.webp','02 室内效果.jpg.webp','03 鸟瞰图.jpg.webp','04 总平面图.jpg.webp','05 爆炸图.jpg.webp','06 细节图.jpg.webp','07 细节图.jpg.webp','08 细节图.jpg.webp','09 夜景图.jpg.webp','10 骨架图.jpg.webp','11 缩小模型.jpg.webp','12 效果图.jpg.webp','13 剖面图.jpg.webp','14 表皮图.png.webp','15 骨架生成图.jpg.webp','16 骨架制作.jpg.webp','17 获奖证书.jpg.webp']},
    {id:'xishui-school',folder:'xishui-school',name:'浠水一中建设工程方案设计',kicker:'EDUCATION / CAMPUS',meta:[['地点','湖北浠水'],['设计时间','2023'],['竣工时间','2026'],['建筑面积','126,000m²']],sections:[['项目概况','项目位于浠水县清泉镇城东六桥旁，规划容纳学生 5400 人，建设内容包括教学楼、实验楼、图书行政综合楼、报告厅、食堂、学生宿舍与风雨操场等。'],['设计理念','以轴串联源远历史，以院融合书香文化，结合浠水一中的悠久历史与“团结、守纪、勤奋、进取”的校训，构建层层递进、均衡有序的校园空间体系。'],['设计策略','以一纵一横两条轴线搭建十字骨架，形成“两轴、三心、四区”的规划结构；通过双首层策略连接上层建筑功能与下层运动、生态休闲空间，塑造垂直立体校园。']],images:['01 首图.gif.webp','02 鸟瞰图.jpg.webp','03 鸟瞰图.jpg.webp','04 鸟瞰图.jpg.webp','05 鸟瞰图.jpg.webp','06 学校主入口.jpg.webp','07 图书馆.jpg.webp','09 风雨操场+食堂.jpg.webp','11 宿舍.jpg.webp','12 校园莲池.jpg.webp','13 下沉庭院.jpg.webp','14 总平面图.jpg.webp','15 架空层平面图.png.webp','16 图书馆一层平面图.png.webp','17 大礼堂一层平面图.png.webp','18 教学楼一层平面图.png.webp','19 教学楼一层平面图.png.webp','20 实验楼一层平面图.png.webp','21 食堂.png.webp']},
    {id:'wuhan-party-school',folder:'wuhan-party-school',name:'武汉市委党校新校区规划设计',kicker:'INSTITUTION / CAMPUS',meta:[['地点','湖北武汉'],['设计时间','2023'],['竣工时间','2024'],['建筑面积','191,579m²']],sections:[['项目概况','为满足武汉市党员干部教育培训需求，新校区规划可供 2000 人同时在校学习并提供住宿。主要功能包括教学楼、实训楼、图书信息中心、办公用房、学术交流中心、食堂与学员宿舍。'],['山水格局','疏密有致的建筑组团构建七条连接北侧山脉与南侧湖水的生态通廊，并结合天然水湾和明渠景观形成两大生态水湾，使校园与山水相互渗透。'],['设计策略','南北仪式轴与东西 700 米人文时空长轴构成清晰的校园序列；公共服务、教学办公和学员宿舍组团动静分区，兼顾环境品质与服务便利性。']],images:['01 首图.gif.webp','02 鸟瞰图.jpg.webp','03 鸟瞰图.jpg.webp','04 夜景鸟瞰图.jpg.webp','05 沿街立面.jpg.webp','06 食堂+会议中心.jpg.webp','07 教学组团.jpg.webp','08 主楼.jpg.webp','09 拱桥.png.webp','10 后勤保障楼.jpg.webp','11 宿舍区.jpg.webp','12 宿舍区.jpg.webp','13 宿舍区.jpg.webp','14 宿舍区.jpg.webp','15 文体馆.jpg.webp','16 宿舍接待中心.jpg.webp','17 文体馆一层平面图.png.webp','18 学术交流中心一层平面图.png.webp','19 行政楼一层平面图.png.webp','20 教学楼一层平面楼.png.webp','21 宿舍平面楼.png.webp','22 主体建成鸟瞰图.jpg.webp','23 主体建成鸟瞰图.jpg.webp','25 总平面图.jpg.webp','26 文体馆剖面图.png.webp','27 学术会议中心剖面图.png.webp']},
    {id:'donghu-bibo-hotel',folder:'donghu-bibo-hotel',name:'东湖碧波宾馆改扩建项目',kicker:'HOSPITALITY / RENOVATION',meta:[['地点','湖北武汉'],['设计时间','2021'],['竣工时间','2022'],['建筑面积','41,486m²']],sections:[['项目概况','项目位于武汉东湖风景区，背靠磨山，西面与北面濒临东湖。宾馆运营近 30 年后建筑与设施严重老化，本次改扩建面向东湖景区与武汉城市发展需求进行整体品质升级。'],['场地与更新','在原有七栋建筑和山岭、缓坡、植被的基础上优化功能与布局，最大限度减少对原有植被的影响，使自然景观渗透建筑空间与院落。'],['设计策略','建筑体量控制在原始植被高度之下，以消隐姿态融入环境；屋顶提取东方双坡顶语言并进行当代演绎，结合自然灰色岩片屋瓦，实现建筑与东湖山水的和谐统一。']],images:['01 首图 无边泳池效果图.gif.webp','02 鸟瞰图.png.webp','03 鸟瞰图.png.webp','04 主入口鸟瞰图.png.webp','05 夜景鸟瞰图.png.webp','06 湖边效果图.png.webp','07 沿湖效果图夜景.png.webp','08餐厅区效果图.png.webp','09 中庭效果图.png.webp','11 总平面图.png.webp','12 立面图.png.webp','13 立面图.png.webp','14 功能分析.jpg.webp','15 功能分析.jpg.webp','16 建筑材质意向.jpg.webp','17 第五立面设计分析.jpg.webp']},
    {id:'xiantao-vocational-campus',folder:'xiantao-vocational-campus',name:'仙桃职业学院职教园区一期建设项目工程',kicker:'VOCATIONAL EDUCATION / CAMPUS',meta:[['地点','湖北仙桃'],['设计时间','2024–2026'],['预计竣工','2027'],['建筑面积','110,806m²']],sections:[['项目概况','项目规划用地 128,188 平方米（约 192.3 亩），主要建设护理教学实训楼、临床与影像教学实训楼、综合教学实训楼、学生食堂、宿舍、看台、公共活动及连廊，并设置人防地下室。'],['设计理念','一期作为职教园区医学院主体，融入育人、文化、实用、管理、社会与发展六大功能，以“大医之门、创新之窗”为目标，表达“立大医之门，传大医之道”的校园精神。'],['建筑与城市空间','以综合实训楼为核心的主教学区面向朝阳大道展开，符号化的“门”向城市传达开放、包容与进取，既构成校园主入口，也成为展示仙桃城市形象的重要界面。']],images:['01 首图 沿河建筑.gif.webp','02 鸟瞰图.jpg.webp','02 鸟瞰图.png.webp','03 鸟瞰图.jpg.webp','04 鸟瞰夜景.jpg.webp','05 沿街立面.jpg.webp','05 沿街立面红色.png.webp','06 机电学院大楼.jpg.webp','07 总平面图.png.webp','08 一期平面图.png.webp','09 二期平面图.png.webp','10 教学组团.png.webp','11 宿舍楼.png.webp','12 机电大楼.png.webp','12 食堂.png.webp','13宿舍组团.png.webp','14 实训楼.png.webp','15宿舍楼.png.webp','16 教学楼.png.webp']}
  ];
  const unbuiltProjects=[
    {id:'haikou-performing-arts',folder:'haikou-performing-arts',name:'海口演艺新空间项目方案设计',kicker:'PERFORMING ARTS / CONCEPT',meta:[['地点','海南海口'],['设计时间','2019–2020'],['基地面积','5,332.41m²'],['建筑面积','12,496.52m²']],sections:[['项目概况','项目位于海口人民剧场规划用地内的原地面停车场，周边分布住宅、会展空间与学校。设计以新的演艺建筑回应城市公共文化生活。'],['设计理念','小剧场、先锋剧场与综合剧场三体并置，通过连续公共坡道相互联系。坡道既连接建筑，也形成大小不同的开放剧场与观演平台。'],['空间策略','建筑底部架空并引入通高水景，与入口大台阶共同构成水剧场；结合屋顶剧场与环形坡道，使整座建筑成为可同时发生多种戏剧活动的演艺空间。']],images:['01 首图.gif.webp','02总平面图.jpg.webp','03 效果图.jpg.webp','04 效果图.jpg.webp','05 室内廊道.jpg.webp','06 剧院.jpg.webp','07 沿街立面.jpg.webp','08 水舞台.jpg.webp','09 漫游坡道.jpg.webp','10 漫游坡道.jpg.webp','11 漫游坡道.jpg.webp','12 效果图.jpg.webp','13 爆炸图.png.webp','14 功能分析.jpg.webp','15 功能分析.png.webp','16 一层平面图.jpg.webp','17 平面图.jpg.webp','18 平面图.jpg.webp','19 平面图.jpg.webp']},
    {id:'leigudun-archaeological-park',folder:'leigudun-archaeological-park',name:'擂鼓墩国家考古遗址公园及周边片区规划策划方案',kicker:'HERITAGE / MASTERPLAN',meta:[['地点','湖北随州'],['设计时间','2024'],['博物馆用地','57,487m²'],['博物馆建筑','47,555m²']],sections:[['项目概况','项目策划与规划范围涵盖擂鼓墩古墓群保护范围及部分建设控制地带，重点包括曾侯乙墓、游客中心、随州市博物馆、青铜古镇与周边城市片区。'],['和谐共融','控制博物馆整体高度，以谦逊姿态守望遗址公园；强化开放性、公共性与城市融合，为公众搭建理解遗址和历史的桥梁。'],['设计策略','以馆藏青铜器簠和铜鉴缶为原型，通过“同质异构”延续老馆构成逻辑并重构空间；以大气简练的现代几何语言抽象青铜器造型，让礼乐文化在当代空间中焕发生机。']],images:['01 首图 博物馆效果图.gif.webp','02 鸟瞰图.png.webp','03 总体鸟瞰图.png.webp','04 鸟瞰图.png.webp','05 主馆鸟瞰图.png.webp','06 编钟博物馆鸟瞰图.png.webp','07 主馆人视图.png.webp','08 主馆爆炸图.png.webp','09 大厅效果图.png.webp','10 编钟博物馆人视图.png.webp','11 考古遗址公园.png.webp','12 考古遗址公园鸟瞰图.png.webp','13 考古遗址公园夜景.png.webp','14 青铜小镇鸟瞰图.png.webp','15 考古遗址公园一层平面图.png.webp','16 博物馆一层平面图.png.webp','17 编钟博物馆一层平面图.png.webp','18 总平面图.png.webp']},
    {id:'hongan-vocational-campus',folder:'hongan-vocational-campus',name:'红安职教中心八里新校区规划方案',kicker:'VOCATIONAL EDUCATION / CAMPUS',meta:[['地点','湖北红安'],['设计时间','2022'],['用地面积','238,979m²'],['建筑面积','120,000m²']],sections:[['项目概况','项目位于红安县八里镇原八里中学校址，新校区规划教学楼、实训楼、培训楼、行政办公楼、图书馆、食堂、体育馆与宿舍等完整职业教育功能。'],['规划策略','总体形成“一心、两轴、七区”的空间格局：以行政楼和图书馆为核心，构建东西、南北十字轴，并划分核心、教学、实训、培训、运动、教师生活与学生生活七个分区。'],['建筑设计','灰红色主调承袭红安地域风貌，举折起落的屋顶回应大别山山势；以院落为基本单元，结合游廊与大小景观庭院，营造灵动朴素、稳重大方且富有活力的校园。']],images:['01 首图 方案A鸟瞰图.gif.webp','02 方案A鸟瞰图.png.webp','03 方案A总平面图.png.webp','04 方案A鸟瞰图.png.webp','05 方案A鸟瞰图.png.webp','06 方案A学生活动中心效果图.png.webp','07 方案A教学楼.png.webp','08 方案A廊下空间.png.webp','09 方案A设计分析.jpg.webp','10 方案A室内效果图.png.webp','11 方案B鸟瞰图.jpg.webp','12 方案B鸟瞰图.jpg.webp','13 方案B夜景.jpg.webp','14 方案B鸟瞰图.JPG.webp','15 方案B宿舍.jpg.webp','16 方案B教学楼.JPG.webp','17 方案B教学楼.jpg.webp','18 方案B校园景观.jpg.webp','19 方案B主楼.jpg.webp','20 方案B总平面图.png.webp','21 报告厅一层平面图.jpg.webp','22 食堂一层平面图.jpg.webp','23 宿舍一层平面图.jpg.webp','24 体育馆一层平面图.jpg.webp','25 周转宿舍一层平面图.jpg.webp']},
    {id:'shenzhen-airport-logistics',folder:'shenzhen-airport-logistics',name:'深圳机场南区国内转运库及东区国际快件一号货站',kicker:'LOGISTICS / AIRPORT',meta:[['地点','广东深圳'],['设计时间','2023'],['南区建筑面积','318,685.20m²'],['东区建筑面积','62,931.58m²']],sections:[['项目概况','南区国内转运库由转运中心、综合仓库、道口和特运库组成，未来与顺丰华南中转场联动运营；东区建设国际快件一号货站及贴临办公建筑，并衔接陆侧、空侧坡道与停机坪。'],['南区设计策略','综合仓库与转运中心通过天棚连接形成整体 L 形体量；曲面空间网格、彩色光电玻璃与波浪形共享天棚将车辆坡道转化为视觉焦点，同时体现标准化、科技化与深圳海洋文化。'],['东区设计策略','银白色冲孔铝板、超白玻璃、飞舞光带与特殊表皮肌理共同塑造流体雕塑般的未来感，与深圳宝安机场 T3 航站楼形成呼应。']],images:['01 首图 南区转运中心.gif.webp','02 南区转运中心鸟瞰图.png.webp','03 南区转运中心效果图.png.webp','04 南区转运中心效果图.png.webp','05 南区转运中心 效果图.png.webp','06南区转运中心 货车停车区.png.webp','07 南区转运中心沿街立面.png.webp','08 南区转运中心侧面.png.webp','09 南区转运中心总平面图.png.webp','10 东区转运中心效果图.png.webp','11 东区转运中心鸟瞰图.png.webp','12 东区转运中心鸟瞰图.png.webp','13 东区转运中心效果图.png.webp','14 东区转运中心效果图.png.webp','15 东区转运中心总平面图.png.webp']},
    {id:'scu-meishan-campus',folder:'scu-meishan-campus',name:'四川大学眉山校区概念性规划设计',kicker:'EDUCATION / CAMPUS PLANNING',meta:[['地点','四川眉山'],['设计时间','2022'],['基地面积','2,000,000m²'],['总建筑面积','1,235,780m²']],sections:[['项目概况','眉山市与四川大学合作共建研究生培养与产学研协同创新基地——四川大学眉山校区。规划用地约 200 公顷，远期师生约 20,000 人、科研机构人员约 14,450 人；两期总建筑面积约 123.58 万平方米。'],['规划与建筑','一期涵盖综合学习中心、公共教学中心、产研创新平台、综合研学群落、师生生活组团、体育馆（场）与行政办公楼。校园以院落、轴线与连续景观组织多元功能，并以现代方式转译四川坡屋顶、传统院落和地域山水意象。'],['核心空间','综合学习中心与行政办公楼通过起伏地景基座整合，图书馆体量悬浮于核心区；教学组团以 L 形体量围合层次丰富的院落；体育综合体沿湖展开，以架空平台、共享服务区与错落天际线形成面向城市的校园门户。']],images:['01 首图.gif.webp','02 总平面图.jpg.webp','03 鸟瞰图.jpg.webp','04 鸟瞰图.jpg.webp','05 教学组团.jpg.webp','06 科创组团.jpg.webp','07 教学组团.jpg.webp','08 国际会议中心.jpg.webp','09 图书馆.jpg.webp','10 校园景观.jpg.webp','11 校园景观.jpg.webp','12 校园景观.jpg.webp','13 技术创新中心.jpg.webp','14 学校大门.jpg.webp','15 教学楼一层平面图.png.webp','16 科创楼一层平面图.png.webp','17 图书馆一层平面图.png.webp','18 图书馆剖面图.png.webp','19 实验楼剖面图.png.webp','20 科创组团剖面图.png.webp','21 教学楼平面图.png.webp','22 教学楼剖面图.png.webp','23 宿舍楼平面图.png.webp','24 体育馆剖面图.png.webp','25 游泳馆剖面图.png.webp','26 宿舍楼剖面图.png.webp']}
  ];
  const allArchitectureProjects=[...architectureProjects,...unbuiltProjects];
  const currentProject=allArchitectureProjects.find(project=>project.id===selectedProject) ?? architectureProjects[0];
  const currentProjectGroup=unbuiltProjects.some(project=>project.id===currentProject.id)?'未建项目':'已建/在建项目';
  const projectImages=currentProject.images;
  useEffect(() => {
    if (imageIndex === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setImageIndex(null);
      if (event.key === 'ArrowLeft') setImageIndex(current => current === null ? null : (current - 1 + projectImages.length) % projectImages.length);
      if (event.key === 'ArrowRight') setImageIndex(current => current === null ? null : (current + 1) % projectImages.length);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [imageIndex, projectImages.length]);
  if (computerOpen) return <div className="computer-app" onClickCapture={(event) => { const label = (event.target as HTMLElement).closest('button')?.textContent?.trim(); if (label === '关于') onOpenAbout(); if (label === '联系方式') onOpenContact(); }}>
    <button className="computer-back" type="button" onClick={() => projectOpen ? setProjectOpen(false) : setComputerOpen(false)}><span>←</span>{projectOpen ? currentProjectGroup : '作品集'}</button>
    <div className="computer-body"><nav>{folders.map((folder,index)=><div className="computer-nav-group" key={folder[1]}><button className={(index===0&&currentProjectGroup==='已建/在建项目')||(index===1&&currentProjectGroup==='未建项目')?'selected':''} type="button"><span className={`computer-icon ${folder[0]}`} aria-hidden="true" />{folder[1]}</button>{index===0 && archiveType==='03' && <div className="architecture-folder-list">{architectureProjects.map(project=><button className={`project-subfolder ${projectOpen&&selectedProject===project.id?'selected':''}`} type="button" key={project.id} onClick={() => { setSelectedProject(project.id); setImageIndex(null); setProjectOpen(true); }}><span className="computer-icon folder" aria-hidden="true" />{project.name}</button>)}</div>}{index===1 && archiveType==='03' && <div className="architecture-folder-list">{unbuiltProjects.map(project=><button className={`project-subfolder ${projectOpen&&selectedProject===project.id?'selected':''}`} type="button" key={project.id} onClick={() => { setSelectedProject(project.id); setImageIndex(null); setProjectOpen(true); }}><span className="computer-icon folder" aria-hidden="true" />{project.name}</button>)}</div>}</div>)}</nav><div className={`computer-preview ${projectOpen?'has-project':''}`}>{projectOpen ? <article className="architecture-project" onContextMenu={event => event.preventDefault()}><header><div><p className="pixel-kicker">{currentProject.kicker}</p><h2>{currentProject.name}</h2></div><dl>{currentProject.meta.map(row=><div key={row[0]}><dt>{row[0]}</dt><dd>{row[1]}</dd></div>)}</dl></header><button className="project-image-button hero-button" type="button" onClick={() => setImageIndex(0)} aria-label="放大查看首图"><img draggable={false} className="project-hero" src={`/projects/${currentProject.folder}/${projectImages[0]}`} alt={`${currentProject.name}首图`} /></button><section className="project-story">{currentProject.sections.map(section=><div key={section[0]}><h3>{section[0]}</h3><p>{section[1]}</p></div>)}</section><div className="project-gallery">{projectImages.slice(1).map((image,index)=><figure key={image}><button className="project-image-button" type="button" onClick={() => setImageIndex(index+1)} aria-label={`放大查看${image}`}><img draggable={false} loading="lazy" src={`/projects/${currentProject.folder}/${image}`} alt={image.replace(/\.(png|jpg)$/i,'')} /></button><figcaption>{String(index+2).padStart(2,'0')} / {image.replace(/^\d+\s*/,'').replace(/高清|\.(png|jpg)$/gi,'')}</figcaption></figure>)}</div></article> : <p>选择一个文件预览</p>}</div></div>
    {imageIndex !== null && typeof document !== 'undefined' && createPortal(<div className="project-lightbox" role="dialog" aria-modal="true" aria-label="项目图片放大预览" onContextMenu={event => event.preventDefault()} onClick={() => setImageIndex(null)}><div className="lightbox-toolbar" onClick={event => event.stopPropagation()}><span>{String(imageIndex+1).padStart(2,'0')} / {projectImages.length}</span><b>{projectImages[imageIndex].replace(/^\d+\s*/,'').replace(/高清|\.(png|jpg|gif)$/gi,'')}</b><button type="button" onClick={() => setImageIndex(null)} aria-label="关闭图片预览">×</button></div><button className="lightbox-nav previous" type="button" onClick={event => { event.stopPropagation(); setImageIndex(current => current === null ? null : (current-1+projectImages.length)%projectImages.length); }} aria-label="上一张">←</button><img draggable={false} onClick={event => event.stopPropagation()} src={`/projects/${currentProject.folder}/${projectImages[imageIndex]}`} alt={projectImages[imageIndex]} /><button className="lightbox-nav next" type="button" onClick={event => { event.stopPropagation(); setImageIndex(current => current === null ? null : (current+1)%projectImages.length); }} aria-label="下一张">→</button></div>, document.body)}
  </div>;
  return <div className="work-app"><div className="folder-heading"><div><p className="pixel-kicker">SELECTED WORK</p><h2>作品档案</h2></div><span>3 ITEMS</span></div><div className="project-grid">{items.map(x=><button key={x[0]} type="button" onClick={() => { setArchiveType(x[0]); setProjectOpen(false); setComputerOpen(true); }} aria-label={`打开${x[1]}`}><div className={`project-thumb ${x[3]}`}><b>{x[0]}</b><img src={x[4]} alt="" /></div><h3>{x[1]}</h3><p>{x[2]} · 2026</p></button>)}</div></div>
}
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
    fetch('/api/messages').then(response => response.ok ? response.json() as Promise<{ messages?: GuestMessage[]; canManage?: boolean }> : Promise.reject()).then(data => {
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
      const data = await response.json() as { message?: GuestMessage; error?: string };
      if (!response.ok) throw new Error(data.error || '留言发送失败');
      if (!data.message) throw new Error('留言发送失败');
      setMessages(current => [data.message!, ...current]);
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
      const data = await response.json() as { deleted?: boolean; error?: string };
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
function Contact() {
  const [mailNotice, setMailNotice] = useState(false);
  const [xiaohongshuOpen, setXiaohongshuOpen] = useState(false);
  useEffect(() => {
    if (!xiaohongshuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setXiaohongshuOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [xiaohongshuOpen]);
  const openMailApp = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setMailNotice(true);
    window.location.assign('mailto:1033391703@qq.com');
  };
  return <><div className="contact-app"><p className="pixel-kicker">NEW MESSAGE</p><h2>一起做点<br />有意思的事。</h2><p>如果你有一个想法、项目，或者只想打个招呼，欢迎来信。</p><a href="mailto:1033391703@qq.com" onClick={openMailApp}>1033391703@qq.com　↗</a>{mailNotice && <p className="mail-notice" role="status">正在尝试打开邮件应用。若没有响应，请确认系统已设置默认邮件应用。</p>}<div className="social-row"><a href="#">INSTAGRAM</a><a href="#">LINKEDIN</a><button type="button" onClick={() => setXiaohongshuOpen(true)}>XIAOHONGSHU</button></div></div>{xiaohongshuOpen && typeof document !== 'undefined' && createPortal(<div className="xiaohongshu-overlay" role="dialog" aria-modal="true" aria-label="小红书二维码" onMouseDown={() => setXiaohongshuOpen(false)}><section className="xiaohongshu-modal" onMouseDown={event => event.stopPropagation()}><header><b>小红书 / XIAOHONGSHU</b><button type="button" aria-label="关闭小红书二维码" onClick={() => setXiaohongshuOpen(false)}>×</button></header><img draggable={false} src="/xiaohongshu-qr.jpg" alt="袁玥的小红书二维码，小红书号 8057074689" /></section></div>, document.body)}</>;
}
function Settings({ appearance, setAppearance, wallpaper, setWallpaper }: { appearance: 'day' | 'night'; setAppearance: (value: 'day' | 'night') => void; wallpaper: 'island' | 'beach' | 'city'; setWallpaper: (value: 'island' | 'beach' | 'city') => void }) { const choices = [{ id: 'day' as const, icon: '☀', label: '白天', english: 'DAY' }, { id: 'night' as const, icon: '☾', label: '黑夜', english: 'NIGHT' }]; const wallpapers = [{ id: 'island' as const, label: '像素岛屿' }, { id: 'beach' as const, label: '椰岛沙滩' }, { id: 'city' as const, label: '城市剪影' }]; return <div className="settings-app"><p className="pixel-kicker">APPEARANCE</p><h2>外观选择</h2><div className="appearance-options">{choices.map(choice => <button key={choice.id} className={`${choice.id} ${appearance === choice.id ? 'selected' : ''}`} onClick={() => setAppearance(choice.id)} aria-pressed={appearance === choice.id}><i>{choice.icon}</i><b>{choice.label}</b><small>{choice.english}</small></button>)}</div><div className="setting-row"><span>当前外观</span><b>{appearance === 'night' ? '黑夜' : '白天'}</b></div><div className="setting-row"><span>像素渲染</span><b>已开启</b></div><p className="wallpaper-heading">桌面壁纸</p><div className="wallpaper-options">{wallpapers.map(choice => <button key={choice.id} className={`${choice.id} ${wallpaper === choice.id ? 'selected' : ''}`} onClick={() => setWallpaper(choice.id)} aria-pressed={wallpaper === choice.id}><i /><b>{choice.label}</b></button>)}</div></div> }
