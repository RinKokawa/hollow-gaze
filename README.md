# Floating Ball

Windows 桌面原型：Tauri 2 + TypeScript + Canvas 2D。默认居中显示，实体球直径 96 个逻辑像素，含光晕的透明窗口为 144 × 144。无账号、网络服务或前端框架。

## 形象

| 名称 | 桌面形象 | 浏览器预览 |
| --- | --- | --- |
| `fairy`（默认） | 原有的深蓝外盘、暖白眼环、蓝色虹膜与圆形高光 | [查看 fairy](desktop/index.html?character=fairy) |
| `youkai` | 绯红外盘、缓转的九瓣暗纹、粉色虹膜与月牙高光 | [查看 youkai](desktop/index.html?character=youkai) |

右击托盘眼球图标，直接选择 `fairy` 或 `youkai`。两者共用同一悬浮窗口，切换不改变球的位置；重启会恢复上次选择。浏览器预览不包含原生桌面交互。

## 参考仓库

- [Chengzhibense/Fairy-DSH](https://github.com/Chengzhibense/Fairy-DSH)：参考 `fairy-visual` 的眼球分层、错拍呼吸及高光随虹膜移动的方式。
- [HQcoolautumn/Fairy_and_YouKai_Lm_studio](https://github.com/HQcoolautumn/Fairy_and_YouKai_Lm_studio)：参考 `public/index.html` 中 YouKai 的花瓣暗纹、红粉色眼层与新月反光。本项目使用 Canvas 重绘，未引入其开场视频、声音或模型服务。

## 启动

Windows 10/11 需要 WebView2 Runtime、Rust MSVC 工具链、Visual Studio C++ Build Tools（含 Windows SDK）和 Node.js/npm。

```sh
npm ci
npm run desktop
```

`npm run build` 生成 `src-tauri/target/release/floatingball.exe`，不生成安装包。已生成的 JS 随项目提供，单独运行 `cargo run --locked --manifest-path src-tauri/Cargo.toml` 也能启动。改动 `ui/orb.ts` 后需先执行 `npm run build:ui` 再重新编译。

## 操作和验收

- 两个形象都会看向桌面鼠标（球外也有效）。绘制时先画外晕、外壳和暗纹，再在固定眼睑内画眼白，最后只移动虹膜、瞳孔及其高光。位移限制在眼白内，减少动画模式下视线保持居中。
- 两个形象都会自动眨眼，右击球体可以立即预览一次。眼睑只遮住眼白、虹膜和高光，外盘保持圆形。系统开启减少动画时不自动眨眼。
- 左键单击球体打开功能面板，可切换形象或触发眨眼。再次单击会聚焦同一个面板；关闭面板不退出悬浮球。
- 按住眼球实体并移动约 5 个逻辑像素开始拖动，不会弹出面板；光晕和四角设计为点穿。将球拖到其他窗口上方，分别点击球内、光晕、四角测试。
- 在 100% 和 150% 缩放的显示器间拖动，观察实体边界是否仍和命中区域重合。
- 在通知区域（可能在折叠菜单中）右击蓝色眼球图标 → **退出悬浮球**。
- 在系统启用减少动画时，眼球保留静态画面。原 GIF 与分层绘制对照仍可通过 `orb-layered.html` 查看。

`ui/orb.ts` 绘制透明背景的分层眼球，`desktop/` 是内嵌前端，`src-tauri/` 管理窗口、托盘和鼠标穿透。原型按屏幕物理坐标约每 24ms 更新窗口级穿透状态；快速跨越圆边后立即点击时可能有一个采样间隔的延迟。
