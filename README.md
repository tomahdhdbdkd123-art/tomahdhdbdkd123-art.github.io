# 圣诞快乐 · 2026

一份可以发给朋友的圣诞小礼物：雪夜屋外 → 推门进屋 → 亲手点亮还没亮的圣诞树 → 音乐响起，祝福浮现。

线上地址：<https://tomahdhdbdkd123-art.github.io/>

## 体验流程

1. **雪夜屋外**：下雪的山林小屋、烟囱炊烟、暖色窗灯、门上的花环。点「推门进去」。
2. **推门转场**：镜头推向木门，门扉打开，暖光铺满画面。
3. **室内**：炉火、落雪的窗、地毯上的礼盒，以及一棵还没亮的冷杉。点「点亮圣诞树」。
4. **点亮**：彩灯自下而上逐盏亮起，树顶金星绽放，浏览器实时合成《Last Christmas》并开始播放。
5. **互动**：按住拖动可以绕着树看；轻点树顶的星星会有金色星屑和风铃；右上角可静音、复制链接（手机上是系统分享面板）。

移动端竖屏、横屏、平板和桌面都做了适配，整个页面是一个约 1 MB 的单文件 HTML，不依赖外部图片、字体或音频。

## 给链接加名字

在地址后加 `?to=收件人&from=你的名字`，页面会自动显示称呼和落款，例如：

```
https://tomahdhdbdkd123-art.github.io/?to=小明&from=小吴
```

- 名字里的中文、空格直接写即可；如果名字含 `&`、`#` 等符号，请先做 URL 编码。
- 最多显示 24 个字符；`to`、`from` 会以纯文本渲染，不会当作 HTML。
- 页面里的「分享」按钮复制链接时会自动去掉 `to`、只保留 `from`，这样对方转发给第三人时不会带着别人的称呼。

## 本地开发

```bash
npm install
npm run build        # 生成根目录 index.html（发布用）、dist/index.html、docs/index.html
npm run serve        # http://127.0.0.1:4173
```

调试用：

- `?debug=interior` 直接进入室内未点亮场景。
- `?debug=lit` 直接进入点亮后的场景（不触发音频）。

重新构建字体子集需要 `assets/fonts/` 下有两个思源宋体 OTF（仓库未提交，约 23 MB）：

- `NotoSerifSC-Light.otf`
- `NotoSerifSC-Regular.otf`

下载地址（jsDelivr 镜像）：

```
https://cdn.jsdelivr.net/gh/googlefonts/noto-cjk@main/Serif/SubsetOTF/SC/NotoSerifSC-Light.otf
https://cdn.jsdelivr.net/gh/googlefonts/noto-cjk@main/Serif/SubsetOTF/SC/NotoSerifSC-Regular.otf
```

构建脚本会自动收集页面里出现的中文字符，只打包用到的字形（两个子集约 190 KB）。

## 目录

```
src/
  index.html      页面骨架与文案
  style.css       排版、响应式与三层 UI
  main.js         流程状态机、相机/灯光过渡、分享、参数
  exterior.js     第一幕：雪夜小屋（3D 场景）
  interior.js     第二、三幕：客厅、壁炉、窗景、礼盒、地毯
  tree.js         程序化冷杉：针叶、挂饰、彩灯、星星
  particles.js    落雪、前景虚化雪片、炊烟、火星、光尘
  textures.js     全部程序化贴图：木纹、石墙、地毯、包装纸、环境反射
  audio.js        《Last Christmas》Web Audio 编曲与合成器
scripts/          截图与交互测试脚本
build.mjs         esbuild 打包 + 字体子集 + 内联成单文件
```

## 音乐说明

页面里的音乐是在浏览器里实时合成的纯器乐改编（D 大调、112 BPM，42 小节约 90 秒循环），不是 Wham! 的原版录音：

- 原版录音有版权，外链音频在微信里也经常被拦截、无法自动播放；
- 全部音色（合成贝斯、铺底弦乐、FM 电钢、铃音主旋律、鼓组、雪橇铃）都由 Web Audio 合成；
- 进入屋内时是风声，点亮后叠入炉火噼啪声与音乐。

《Last Christmas》词曲版权归 George Michael 所有，本页面仅作个人节日问候用途。

字体：Cormorant Garamond、Noto Serif SC，均为 SIL Open Font License。
