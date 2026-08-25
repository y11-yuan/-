# 像素桌面个人网站

一个以 1990 年代复古电脑桌面为灵感的互动式个人网站。访问者可以像操作桌面系统一样，点击图标、菜单和 Dock 浏览个人介绍、作品、笔记与联系方式。

## 在线预览

https://your-name-creative-portfolio.peppy-mink-0382.chatgpt.site

## 主要功能

- 原创热带海岛像素壁纸
- 像素风启动与加载动画
- 加载完成提示音
- 桌面显示后启用的双音符点击音效
- 可点击的桌面图标、开始菜单和底部 Dock
- 欢迎、关于、作品、笔记、联系和桌面设置窗口
- 紫色、青绿色和珊瑚色主题切换
- 桌面端与移动端响应式布局
- 支持 `prefers-reduced-motion` 无障碍设置

## 技术栈

- React 19
- Next.js 16 / Vinext
- TypeScript
- Vite 8
- Tailwind CSS 4
- OpenAI Sites / Cloudflare Workers

## 本地运行

需要 Node.js 22.13 或更高版本。

```bash
npm install
npm run dev
```

正式构建：

```bash
npm run build
```

## 项目结构

```text
app/
  page.tsx          复古桌面界面与交互逻辑
  globals.css       像素视觉、窗口、启动动画和响应式样式
  layout.tsx        网站元数据与社交分享设置
site-public/
  pixel-island.png  桌面壁纸
  og.png            社交分享卡片
  audio/            网站实际使用的音效
.openai/
  hosting.json      Sites 托管配置
```

## 后续替换内容

- `YOUR NAME`、`YY` 与职业描述
- 个人简介、城市和服务范围
- 作品名称、年份、说明及项目图片
- 联系邮箱与社交平台链接
- 网站域名和公开访问设置

## 说明

当前展示内容为个人网站基础模板，视觉素材与页面结构均为本项目原创实现。请在正式公开前替换占位个人信息和联系方式。
