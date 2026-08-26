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

function Welcome({ onExplore }: { onExplore: () => void }) { return <div className="welcome-app"><div className="welcome-copy"><p className="pixel-kicker">HELLO, WORLD!</p><h1>欢迎来到<br /><em>我的数字岛屿</em></h1><p>这里收藏着我的作品、想法与正在发生的小事。像逛一台旧电脑那样，随意点开看看吧。</p><button className="pixel-button" onClick={onExplore}>打开作品集 →</button></div><div className="pixel-portrait"><div className="sun" /><div className="avatar avatar-welcome"><img src="/avatar-waving.gif" alt="袁玥挥手的像素人物头像" /></div><p>袁玥<br /><span>CREATIVE / DESIGNER</span></p></div></div> }
function About() { return <div className="document-app"><aside><div className="avatar-small avatar-character"><img src="/avatar-waving.gif" alt="袁玥挥手打招呼" /></div><b>袁玥</b><small>独立创意工作者</small><hr /><p>📍 Shanghai</p><p>● Available</p></aside><article><p className="pixel-kicker">README.TXT</p><h2>你好，我是<br />袁玥。</h2><p>我在策略、文化与设计的交汇处工作，把复杂的想法变成简单、有人情味且令人记住的体验。</p><h3 className="skill-heading">技能</h3><div className="skill-list"><span>AI产品设计</span><span>数字交互</span><span>建筑设计</span><span>家具设计</span><span>室内设计</span><span>创意生产</span><span>跨专业学习</span></div><p className="placeholder-note">这是一段临时介绍，之后会替换成你的真实经历与故事。</p></article></div> }
function Work() {
  const [computerOpen, setComputerOpen] = useState(false);
  const [archiveType, setArchiveType] = useState('');
  const [projectOpen, setProjectOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState('dakecheng');
  const [imageIndex, setImageIndex] = useState<number | null>(null);
  const items=[['01','数字交互作品','ART DIRECTION','coral','/projects/digital-interaction.webp'],['02','AI产品','DIGITAL EXPERIENCE','aqua','/projects/ai-product.webp'],['03','建筑设计作品','IDENTITY / EDITORIAL','purple','/projects/architecture-design.webp']];
  const folders=[['folder','项目'],['folder','实验室'],['folder','资源'],['person','关于'],['mail','联系方式'],['briefcase','工作经历']];
  const architectureProjects=[
    {id:'dakecheng',folder:'dakecheng',name:'大科城科创大厦提质改造',kicker:'ARCHITECTURE / RENOVATION',meta:[['地点','湖南长沙'],['设计时间','2018–2019'],['竣工时间','2020'],['建筑面积','15,233m²']],sections:[['项目概况','原科创大厦于 2001 年建成并投入使用，总建筑面积 13,198m²，存在配套功能少、墙体墙面剥落等问题。项目更新创业大厦外观，并完善其配套设施。'],['设计原则','在不改变原有主体结构、保持建筑主体体量关系的基础上，以安全且易于装配的手法，对建筑形象进行颠覆性的重塑。'],['设计理念','自然生长：提取山丘的意向与轮廓。新陈代谢：以组装单元建立模块、秩序、活力、可变与弹性。']],images:['01首图 A栋南侧立面镜头缓慢前移.gif','02 A栋南侧立面高清.png','03 缝隙中的直跑楼梯高清.png','04东北角沿街透视高清.png','05建筑改造前高清.png','06建筑改造后高清.png','07科创服务中心沿街主入口高清.png','08斜坡屋顶活动平台高清.png','09沿街立面效果图高清.png','09沿街主立面高清.png','10主入口大厅高清.png','11主入口广场高清.png','12主入口廊道高清.png','13建筑立面生成逻辑.jpg','14总平面图.png','15扩建廊道轴侧.jpg','16效果图02.jpg','17效果图07.jpg','18效果图.jpg','19首层平面图.jpg']},
    {id:'luotian',folder:'luotian',name:'罗田义水半岛城市更新项目',kicker:'URBAN RENEWAL / CULTURE',meta:[['地点','湖北罗田'],['设计时间','2025'],['预计竣工','2027'],['建筑面积','96,457.06m²']],sections:[['项目概况','项目依托独特地形地貌塑造微缩大别山民居肌理，以京剧之源作为精神内核，打造“庙会民俗 + 戏剧文化”的国潮时尚演艺街区。建设内容涵盖商业街区、戏剧演绎戏台、工人文化宫、剧场、餐饮、酒店及文化体验空间。'],['设计理念','通过园林式布局、景观水系、内庭院与沿河景观带，将现代特色商业与自然环境相结合，创造层次丰富、形式多样的整体空间。'],['功能布局','国潮街区、酒吧街区、文化体验区、文化配套区、精品餐饮区和温泉酒店区共同构成复合型城市文化生活目的地。']],images:['01 首图 阁楼.gif','02 岸景.png','03 阁楼夜景.png','04 鸟瞰图.png','05 鸟瞰图.png','06 局部鸟瞰.png','07 局部鸟瞰.png','08 岸景.png','09 街景.png','10总平面图.png','11大剧院和工人体育馆一层平面图.png','12酒吧街一层平面图.png','13 一层平面图.png','14功能分区.png','15 规划结构.png']},
    {id:'yichang-hospital',folder:'yichang-hospital',name:'协和宜昌医院建设项目',kicker:'HEALTHCARE / CAMPUS',meta:[['地点','湖北宜昌'],['设计时间','2024'],['竣工时间','2026'],['建筑面积','121,000m²']],sections:[['项目概况','项目依托宜昌市中心人民医院，由华中科技大学同济医学院附属协和医院输出建设，规划床位 1000 张。新建内容包括核素治疗中心、肿瘤放疗中心、科研教学中心、住院大楼及配套设施。'],['设计理念','方案受宜昌山水城市文化启发，提炼山水元素并与周边生态融合，形成“山庭水院，绿树常青”的整体建筑意向。'],['规划与建筑','主体建筑将用地划分为建筑围合的休憩水院与保留自然景观的山庭；水波立面、森林形态穿孔铝板和“生命之树”入口共同营造高效且富有人文关怀的医疗环境。']],images:['01 首图 沿街效果图.gif','02 沿街立面.jpg','03 鸟瞰图.jpg','04 鸟瞰图.jpg','05 鸟瞰图.jpg','06 鸟瞰图.jpg','07 夜景鸟瞰.jpg','08 效果图.jpg','09 效果图.jpg','10 入口雨棚.jpg','11 室内效果图.jpg','12 室内效果图.jpg','13 室内效果图.jpg','14 总平面图.jpg','15 放疗中心一层平面.png','16 肿瘤治疗中心一层平面.png','17 住院大楼一层平面.png']},
    {id:'anji-fishing-center',folder:'anji-fishing-center',name:'安吉龙山源遗址公园垂钓中心',kicker:'BAMBOO / BUILT WORK',meta:[['地点','浙江安吉'],['设计时间','2019'],['竣工时间','2019'],['建筑面积','164m²']],sections:[['项目概况','建造作品“YU 舍”为第二届全国竹设计建造大赛的落地建造项目。场地位于安吉龙山源遗址公园墓葬群中一处幽静的临水山坡，以竹材塑造集垂钓、休憩与赏景于一体的公园配套建筑。'],['设计理念','“YU 舍”取八卦阴阳鱼的形态栖居于山水林之间，既展现两条鱼相互交融咬合的混沌状态，也隐喻世间万物所具有的双重性。'],['建造与材料','项目采用竹木结构，通过骨架生成、表皮组织与现场制作，将参数化形态转化为可落地建造的空间，并获得第二届全国竹设计建造大赛奖项。']],images:['01 首图.gif','02 室内效果.jpg','03 鸟瞰图.jpg','04 总平面图.jpg','05 爆炸图.jpg','06 细节图.jpg','07 细节图.jpg','08 细节图.jpg','09 夜景图.jpg','10 骨架图.jpg','11 缩小模型.jpg','12 效果图.jpg','13 剖面图.jpg','14 表皮图.png','15 骨架生成图.jpg','16 骨架制作.jpg','17 获奖证书.jpg']},
    {id:'xishui-school',folder:'xishui-school',name:'浠水一中建设工程方案设计',kicker:'EDUCATION / CAMPUS',meta:[['地点','湖北浠水'],['设计时间','2023'],['竣工时间','2026'],['建筑面积','126,000m²']],sections:[['项目概况','项目位于浠水县清泉镇城东六桥旁，规划容纳学生 5400 人，建设内容包括教学楼、实验楼、图书行政综合楼、报告厅、食堂、学生宿舍与风雨操场等。'],['设计理念','以轴串联源远历史，以院融合书香文化，结合浠水一中的悠久历史与“团结、守纪、勤奋、进取”的校训，构建层层递进、均衡有序的校园空间体系。'],['设计策略','以一纵一横两条轴线搭建十字骨架，形成“两轴、三心、四区”的规划结构；通过双首层策略连接上层建筑功能与下层运动、生态休闲空间，塑造垂直立体校园。']],images:['01 首图.gif','02 鸟瞰图.jpg','03 鸟瞰图.jpg','04 鸟瞰图.jpg','05 鸟瞰图.jpg','06 学校主入口.jpg','07 图书馆.jpg','09 风雨操场+食堂.jpg','11 宿舍.jpg','12 校园莲池.jpg','13 下沉庭院.jpg','14 总平面图.jpg','15 架空层平面图.png','16 图书馆一层平面图.png','17 大礼堂一层平面图.png','18 教学楼一层平面图.png','19 教学楼一层平面图.png','20 实验楼一层平面图.png','21 食堂.png']},
    {id:'wuhan-party-school',folder:'wuhan-party-school',name:'武汉市委党校新校区规划设计',kicker:'INSTITUTION / CAMPUS',meta:[['地点','湖北武汉'],['设计时间','2023'],['竣工时间','2024'],['建筑面积','191,579m²']],sections:[['项目概况','为满足武汉市党员干部教育培训需求，新校区规划可供 2000 人同时在校学习并提供住宿。主要功能包括教学楼、实训楼、图书信息中心、办公用房、学术交流中心、食堂与学员宿舍。'],['山水格局','疏密有致的建筑组团构建七条连接北侧山脉与南侧湖水的生态通廊，并结合天然水湾和明渠景观形成两大生态水湾，使校园与山水相互渗透。'],['设计策略','南北仪式轴与东西 700 米人文时空长轴构成清晰的校园序列；公共服务、教学办公和学员宿舍组团动静分区，兼顾环境品质与服务便利性。']],images:['01 首图.gif','02 鸟瞰图.jpg','03 鸟瞰图.jpg','04 夜景鸟瞰图.jpg','05 沿街立面.jpg','06 食堂+会议中心.jpg','07 教学组团.jpg','08 主楼.jpg','09 拱桥.png','10 后勤保障楼.jpg','11 宿舍区.jpg','12 宿舍区.jpg','13 宿舍区.jpg','14 宿舍区.jpg','15 文体馆.jpg','16 宿舍接待中心.jpg','17 文体馆一层平面图.png','18 学术交流中心一层平面图.png','19 行政楼一层平面图.png','20 教学楼一层平面楼.png','21 宿舍平面楼.png','22 主体建成鸟瞰图.jpg','23 主体建成鸟瞰图.jpg','25 总平面图.jpg','26 文体馆剖面图.png','27 学术会议中心剖面图.png']},
    {id:'donghu-bibo-hotel',folder:'donghu-bibo-hotel',name:'东湖碧波宾馆改扩建项目',kicker:'HOSPITALITY / RENOVATION',meta:[['地点','湖北武汉'],['设计时间','2021'],['竣工时间','2022'],['建筑面积','41,486m²']],sections:[['项目概况','项目位于武汉东湖风景区，背靠磨山，西面与北面濒临东湖。宾馆运营近 30 年后建筑与设施严重老化，本次改扩建面向东湖景区与武汉城市发展需求进行整体品质升级。'],['场地与更新','在原有七栋建筑和山岭、缓坡、植被的基础上优化功能与布局，最大限度减少对原有植被的影响，使自然景观渗透建筑空间与院落。'],['设计策略','建筑体量控制在原始植被高度之下，以消隐姿态融入环境；屋顶提取东方双坡顶语言并进行当代演绎，结合自然灰色岩片屋瓦，实现建筑与东湖山水的和谐统一。']],images:['01 首图 无边泳池效果图.gif','02 鸟瞰图.png','03 鸟瞰图.png','04 主入口鸟瞰图.png','05 夜景鸟瞰图.png','06 湖边效果图.png','07 沿湖效果图夜景.png','08餐厅区效果图.png','09 中庭效果图.png','11 总平面图.png','12 立面图.png','13 立面图.png','14 功能分析.jpg','15 功能分析.jpg','16 建筑材质意向.jpg','17 第五立面设计分析.jpg']}
  ];
  const currentProject=architectureProjects.find(project=>project.id===selectedProject) ?? architectureProjects[0];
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
  if (computerOpen) return <div className="computer-app">
    <button className="computer-back" type="button" onClick={() => projectOpen ? setProjectOpen(false) : setComputerOpen(false)}><span>←</span>{projectOpen ? '项目' : '作品集'}</button>
    <div className="computer-body"><nav>{folders.map((folder,index)=><div className="computer-nav-group" key={folder[1]}><button className={index===0?'selected':''} type="button"><span className={`computer-icon ${folder[0]}`} aria-hidden="true" />{folder[1]}</button>{index===0 && archiveType==='03' && <div className="architecture-folder-list">{architectureProjects.map(project=><button className={`project-subfolder ${projectOpen&&selectedProject===project.id?'selected':''}`} type="button" key={project.id} onClick={() => { setSelectedProject(project.id); setImageIndex(null); setProjectOpen(true); }}><span className="computer-icon folder" aria-hidden="true" />{project.name}</button>)}</div>}</div>)}</nav><div className={`computer-preview ${projectOpen?'has-project':''}`}>{projectOpen ? <article className="architecture-project"><header><div><p className="pixel-kicker">{currentProject.kicker}</p><h2>{currentProject.name}</h2></div><dl>{currentProject.meta.map(row=><div key={row[0]}><dt>{row[0]}</dt><dd>{row[1]}</dd></div>)}</dl></header><button className="project-image-button hero-button" type="button" onClick={() => setImageIndex(0)} aria-label="放大查看首图"><img className="project-hero" src={`/projects/${currentProject.folder}/${projectImages[0]}`} alt={`${currentProject.name}首图`} /></button><section className="project-story">{currentProject.sections.map(section=><div key={section[0]}><h3>{section[0]}</h3><p>{section[1]}</p></div>)}</section><div className="project-gallery">{projectImages.slice(1).map((image,index)=><figure key={image}><button className="project-image-button" type="button" onClick={() => setImageIndex(index+1)} aria-label={`放大查看${image}`}><img loading="lazy" src={`/projects/${currentProject.folder}/${image}`} alt={image.replace(/\.(png|jpg)$/i,'')} /></button><figcaption>{String(index+2).padStart(2,'0')} / {image.replace(/^\d+\s*/,'').replace(/高清|\.(png|jpg)$/gi,'')}</figcaption></figure>)}</div></article> : <p>选择一个文件预览</p>}</div></div>
    {imageIndex !== null && typeof document !== 'undefined' && createPortal(<div className="project-lightbox" role="dialog" aria-modal="true" aria-label="项目图片放大预览" onClick={() => setImageIndex(null)}><div className="lightbox-toolbar" onClick={event => event.stopPropagation()}><span>{String(imageIndex+1).padStart(2,'0')} / {projectImages.length}</span><b>{projectImages[imageIndex].replace(/^\d+\s*/,'').replace(/高清|\.(png|jpg|gif)$/gi,'')}</b><button type="button" onClick={() => setImageIndex(null)} aria-label="关闭图片预览">×</button></div><button className="lightbox-nav previous" type="button" onClick={event => { event.stopPropagation(); setImageIndex(current => current === null ? null : (current-1+projectImages.length)%projectImages.length); }} aria-label="上一张">←</button><img onClick={event => event.stopPropagation()} src={`/projects/${currentProject.folder}/${projectImages[imageIndex]}`} alt={projectImages[imageIndex]} /><button className="lightbox-nav next" type="button" onClick={event => { event.stopPropagation(); setImageIndex(current => current === null ? null : (current+1)%projectImages.length); }} aria-label="下一张">→</button></div>, document.body)}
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
