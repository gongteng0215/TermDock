# TermDock 更新记录

[English](RELEASE_NOTES.md)

## v0.1.56 (2026-12-02)

### 主要更新

- 点击新建 Session、设置等弹窗外的空白处，窗口保持打开，已填内容得以保留。终端搜索和命令历史弹窗也采用相同行为。
- 修复粘贴 `logging.shutdown()` 等代码时误报关机命令的问题。Saber 的待确认提示移到状态栏上方。
- 终端回滚历史增至 10 万行，**Alt+Shift+C** 可复制仍保留的终端文本，命令结束时视图跟随到底部。
- 终端输出分批处理并限制积压。传输进度只更新受影响的行和摘要，SQLite 传输历史采用增量写入。主机监控分批采集各会话。
- Saber 改用预生成的透明动画，包含协调后的衣料摆动、眨眼和光效。更换背景或调整外观设置时预处理背景模糊。
- 收紧 Saber 的文件与会话控件、健康条、传输条和导航，给终端留出更多空间。披风可搭在终端右下角，鼠标操作仍传给终端。

### 发布说明

- 提供 Windows 安装包和 ZIP，以及 macOS Intel、Apple Silicon 的 DMG 和 ZIP。本次执行类型检查、生产构建和产物检查，跳过安装冒烟测试。

## v0.1.55 (2026-11-11)

### 主要更新

- 新增 **Alt+K** 清空当前终端显示，右键菜单同步显示快捷键；不发送远端命令，不中断正在运行的脚本。
- 普通按键通过保持顺序的单向通道发送，保留危险命令确认，减少逐键等待返回；交互 SSH 及跳板连接关闭小包聚合等待。
- 终端编辑器状态改为缓冲区事件通知，取消每 200ms 全标签扫描；隐藏终端跳过尺寸计算，尺寸变化通知合并到一帧处理。
- 终端 WebGL 按需创建，最多缓存最近使用的两个标签；窗口隐藏后释放，恢复后重建，保留缓冲区、滚动历史及 SSH 连接，GPU 不可用时使用内置渲染器。
- 终端、文件和会话面板增加重绘边界与行模型缓存；文件搜索索引与排序拆开，输入时不再反复排序、解析修改时间。
- 界面健康及进程轮询在隐藏时暂停，恢复可见后刷新；静默刷新减少加载状态更新，后台传输与独立任务、主机监控继续运行。
- 传输进度按任务保留最新累计值，普通进度每 100ms 合并显示；状态切换、完成、失败及取消立即处理，不限制实际传输速度。
- 传输及历史按键合并后每批只排序一次；历史记录移出 React 状态更新函数副作用。SQLite 历史改为事务内差异写入，保留表结构、接口及即时保存时机。
- 去掉命令历史重复保存，状态汇总改为单次遍历。
- 终端菜单独立绘制；Saber 全身轮廓光改为静态白色柔光，保留呼吸背光、衣摆与头发动画、眨眼及剑光。

### 发布说明

- 本次执行编译、生产构建及产物检查；按要求跳过自动化运行时、UI、安装冒烟测试及性能基准，不宣称已测得具体延迟或帧率提升。
- 提供 Windows 安装包/ZIP 和 macOS Intel、Apple Silicon 的 DMG/ZIP；签名与公证取决于发布凭据，以流程实际结果为准。

## v0.1.54 (2026-11-09)

### 主要更新

- 新增 Saber Royal Watch 皮肤：全身人物、统一窗口边框、紧凑终端、金色控件及半透明文件、会话和终端面板。
- 内置 13 张场景背景，默认每 30 分钟轮换；右下角 Appearance 支持固定背景、手动选图、顺序或随机轮换、间隔、渐变、亮度、模糊和面板透明度。
- 内置 17 首音乐，保留日文原名，支持选曲、上一首/下一首、音量、静音及列表循环、单曲循环和随机播放。启动保持暂停，记住曲目、模式和音量。
- 增加可暂停的衣摆和头发动画、眨眼及剑光；颈部、胸甲和腿部盔甲在衣物变形后固定，减少动态效果或渲染不可用时显示静态人物。
- Saber 外观、音乐及动画控件统一使用英文；健康指标保留区分状态的颜色，滚动条跟随主题色。
- 窗口与任务栏图标跟随皮肤切换并支持切回。Windows 快捷方式仅更新当前安装，保留原有详情与回退副本。
- 调整 SFTP 标题间距、横向滚动、传输计数及弹窗层级。

### 发布说明

- 已执行本地生产构建及包内容、哈希检查；按用户要求跳过自动化运行时、UI 和安装冒烟测试，视觉与播放效果由用户手动确认。
- 音乐和背景本地打包，无需外部流媒体或模型下载。
- 提供 Windows 安装包/ZIP 及 macOS Intel、Apple Silicon 的 DMG/ZIP；签名及公证状态取决于发布流程中可用的凭据。

## v0.1.53 (2026-11-06)

### 主要变化

- 终端标签新增“忙碌中 / 空闲 / 检测中 / 未知”及连接状态，用颜色区分；悬停忙碌标签可查看检测到的程序名称。
- 通过独立 SSH 通道约每两秒采样任务状态，脚本暂时没有输出时仍可保持忙碌。监测不会向用户命令行插入内容，也不修改 Shell 启动文件；不兼容的进程查询显示“未知”，断开或关闭标签后停止监测。
- 在 Server Health 侧栏直接展示显卡名称、GPU 利用率及已用/总显存，支持多卡；缺失读数显示为 `—`，无法采集时显示原因提示。
- 编辑器专注模式下，非当前标签仍保留状态标识。
- 发布打包使用与 Intel、Apple Silicon 匹配的 macOS 构建环境，并在更新元数据中同时保留两种架构。

### 发布说明

- 任务状态检测依赖兼容的远端进程列表及 SSH 服务进程层级。GPU 监控需要 NVIDIA 显卡和远端 `nvidia-smi`，支持兼容的 WSL 会话。
- 本次仅执行编译检查、生产构建及发布产物检查，未运行自动化运行时、UI 或安装冒烟测试。
- Windows 提供安装包和 ZIP；macOS 提供 Intel 与 Apple Silicon 的 DMG 和 ZIP。

## v0.1.52 (2026-11-04)

### 主要变化

- 终端标签支持拖动排序、双击或右键重命名，以及右键左移/右移；命名仅影响当前标签，留空可恢复会话名称。
- Server Health 详情采用更紧凑的指标卡和可滚动内容区，减少重复信息，并保持底部操作按钮可见。
- 新增 GPU 概览和独立详情页，支持 NVIDIA 显卡及兼容的 WSL 会话，展示多卡利用率、显存、温度、功耗和驱动版本。远端需提供 `nvidia-smi`；不可用读数显示为 `—`。
- GPU 查询独立限时执行，失败不会丢弃 CPU、内存等常规健康指标。
- 修复 SSH 连接建立前或建立过程中的终端尺寸丢失，改善长命令粘贴、自动换行和光标编辑；流式解码保留跨数据包的中文及 emoji。
- Ctrl+C 统一发送一次中断并回到历史输出底部，不受选区影响；SSH PTY 请求关闭控制字符的 `^C` 回显。
- 终端及标签页右键菜单移至全局浮层，避免被传输栏和底部 Dock 遮挡，并修复 Esc 关闭菜单。
- 全局错误提示默认 8 秒后收起，悬停或键盘焦点在提示内时暂停。

### 发布说明

- 本次只执行生产构建及发布产物检查，未运行自动化运行时、UI 或安装冒烟测试。
- Windows 提供安装包和 ZIP；macOS 提供 Intel 与 Apple Silicon 的 DMG 和 ZIP。

## v0.1.51 (2026-08-25)

### 主要变化

- Server Health 改为紧凑诊断仪表盘，统一展示固定刻度的 CPU、内存和磁盘资源条，并补充负载、网络吞吐、Swap、运行时间及失败服务信息。
- Fleet Health 新增严重度汇总卡、清晰的 0–100% 资源趋势、独立负载/网络/服务图表、精确悬停值，以及更宽且滚动安全的 Operations Hub 布局。
- Fleet 巡检基于持久化计数器计算真实区间 CPU 与网络速率；SQLite schema v13 保存更丰富的原始采样与聚合指标。
- 修复 Default 窄侧栏的健康标题、监控按钮字号、服务器上下文层级和网络数据截断，并同步兼容 Cockpit 主题。
- 终端标签右键菜单新增“复制窗口”；复制项在原标签右侧建立独立 SSH 连接并立即激活。

### 当前验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- `pnpm run test:fleet-health-incidents` 已通过。
- Default、Tech、Industrial 三种主题在 1680px 与 1200px 宽度下的健康布局及“复制窗口”定向交互验证均已通过。
- `pnpm run smoke:ui` 已通过：52 项通过，0 项失败，0 项跳过。
- `pnpm run smoke:ui:packaged` 已通过：52 项通过，0 项失败，0 项跳过。

## v0.1.50 (2026-08-19)

发布类型：稳定版

### 主要变化

- 新增工业风 Cockpit 主题，作为更克制、更紧凑的控制台方案，同时完整保留 Default 与原有科技风主题。
- 调整 Cockpit 窗口控制、面板层级、导航和紧凑列表节奏，在桌面及窄窗口尺寸下提升日常运维可读性。
- SFTP 支持 Ctrl/Cmd 与 Shift 多选，可批量下载、删除和复制路径；危险操作使用项目风格确认框。
- SFTP 长文件名与长路径采用安全省略、完整悬停提示和右键路径预览，避免挤压操作区。
- 新增按会话记忆的 SFTP 搜索、文件/文件夹筛选、名称/大小/修改时间排序，以及一键选择当前结果。
- 大型 SFTP 目录使用稳定虚拟列表，同时保持原有紧凑行高；定向验证覆盖 240 项目录。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- `pnpm run smoke:ui` 已通过：52 项通过，0 项失败。
- `pnpm run smoke:ui:packaged` 已通过：52 项通过，0 项失败。
- Industrial/SFTP 定向验证已通过：覆盖 240 个远程条目，1200px 下无横向溢出。
- Windows 打包与 GitHub Actions 发行产物由正式发布工作流验证。

## v0.1.43 (2026-07-25)

发布类型：稳定版

### 主要变化

- 壳层主题轴：**默认**工作台 + **科技风（Cockpit）**控制台（与强调色 / 密度正交）。
- Tech Cockpit：浮动 SFTP / Sessions / Health / History 面板、顶栏 HUD、底栏 Dock；切换时默认青色强调色。
- Windows 无边框透明窗支持 Tech 空隙透桌面；Default 仍用不透明底。
- 布局打磨：侧栏列表更紧凑、Server Health 单环进度、SFTP 栏加宽、终端内边距、Dock 等比防变形。
- 应用图标更新为最终赛博运维标（`build/icon.ico` / `.icns`）。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。

## v0.1.42 (2026-07-22)

发布类型：稳定版

### 主要变化

- SFTP Explorer 瘦身：去掉常驻 `Current:` / 不可写提示 / 拖拽说明，列表上移；真实错误与删除进度保留。
- 大量小文件上传打磨（`P0-E2`）：
  - 上传批次改用并发 `expandUploadPaths` 展开本地树。
  - 空闲可复用 SFTP 通道池对齐每标签 in-flight 上限（2）。
  - 远端建目录先 `stat` 再 `mkdir`，减少已存在路径的失败往返。
  - 新增 `bench:transfer:small-files` 基准脚本。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- `pnpm run bench:transfer:small-files` 已通过。
- `pnpm run bench:transfer:memory` 已通过。

## v0.1.41 (2026-07-16)

发布类型：稳定版

### 主要变化

- SQLite 持久化硬化（`v0.1.40` 之后）：
  - 会话切到 SQLite 权威存储，保留 JSON 镜像/回滚。
  - Phase 4 耐久偏好端口（schema v6）与 Phase 5 凭据安全 `.tdbackup` 导入/导出。
  - WAL + 崩溃恢复验证（`test:session-sqlite-crash-recovery`）。
- 应用备份 UX：
  - `.tdbackup` 向导支持 Escape 安全三选一、中文覆盖、危险确认，以及设置 > 诊断中的导入/导出入口。
  - smoke hook + 预览流程用于打包验证。
- 启动性能（`P0-E1`）：
  - 懒加载 `TerminalWorkspace`，启动时不再 preload `vendor-xterm` / `renderer-terminal`。
  - `bench:startup` 脚本约 0.76 MiB / ~0.22 MiB gzip（原 ~1.22 MiB）。
- 传输运行时（`P0-E2`）：
  - 下载侧 SFTP 通道复用池对齐上传复用，并按标签限制 in-flight 数量。
- 渲染器稳定性：
  - 修复 selection-prune 无限重渲染循环（曾导致 smoke/UI 异常）。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- `pnpm run bench:startup` 已通过（脚本约 0.76 MiB）。
- `pnpm run bench:transfer:memory` 已通过。
- `pnpm run test:session-sqlite-crash-recovery` 已通过。
- `pnpm run test:session-sqlite-app-backup` 已通过。
- `pnpm run smoke:ui` → `PASS 51 / FAIL 0`（`artifacts/smoke/2026-07-16T09-27-19-124Z/summary.json`）。
- `pnpm run smoke:ui:packaged` → `PASS 51 / FAIL 0`（`artifacts/smoke/2026-07-16T09-37-42-134Z/summary.json`）。

### 升级说明

- 升级后首次启动可能将现有 JSON 会话数据导入 SQLite；会写入一次性 `sessions.json.pre-sqlite-cutover` 备份以便回滚。
- `.tdbackup` 恢复会替换耐久 SQLite 表；应用前请查看预览并选择重复策略。

## v0.1.40 (2026-07-15)

发布类型：稳定版

### 主要变化

- 可恢复全局错误路由：
  - 会话创建、片段管理器、会话模板、命令历史和会话分组现在会给出情境指引，并一键跳到对应管理器。
- Operation Center 跟进：
  - 可一键拆除当前标签的全部端口转发，按标签或跨标签重试失败传输，并直接打开 Retry Center。
- 正式性能基准：
  - 新增 `bench:startup` 和 `bench:transfer:memory` 脚本，在 `artifacts/benchmark/` 记录可复现的启动负载与传输内存证据。
- 持久化路线图：
  - 新增英文 / 简体中文 SQLite 迁移规划，覆盖当前 JSON/keytar 持久化、目标 schema、分阶段落地与回滚策略（仅规划，尚未切库）。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- `pnpm run bench:startup` 已通过。
- `pnpm run bench:transfer:memory` 已通过。

## v0.1.39 (2026-07-14)

发布类型：稳定版

### 主要变化

- 界面密度设置：
  - 设置 > 工作区可选择「紧凑 / 宽松」。
  - 紧凑（默认）会尽可能压紧侧栏、会话列表、命令历史和传输文字；宽松保留更大间距。
- Retry Center 与传输面板优化：
  - Retry Center 底部操作按选择 / 导出 / 重试 / 删除分组，删除类按钮使用危险样式。
  - 宽松密度下传输面板标题和进度文字更清晰。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。

## v0.1.38 (2026-07-13)

发布类型：稳定版

### 主要变化

- 工作台主题色：
  - 设置 > 工作区可选择海洋蓝、淡紫色、薄荷绿、琥珀黄、玫瑰粉；整套工作台（表面、边框、选中态、主操作）都会跟随色调，而不只是按钮。
- UI 清晰度优化：
  - 提升面板对比度与选中态、按钮层级更清晰、分区标题增加图标，并改进空终端 / 空列表状态。
  - 修复会话面板齿轮图标对齐，并让列表与设置面板的滚动条重新可见。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。

## v0.1.37 (2026-07-10)

发布类型：稳定版

### 主要变化

- 特权远程文件写回：
  - 打开不可写远程文件（例如 `/etc` 下）时，可选择只读打开，或「暂存 + `sudo install`」写回。
  - 建议的 install 命令在成功后会用 `rm -f` 清理 staging 副本；`sudo -n` 自动写回成功后也会删除暂存文件。
- SFTP 路径跳转：
  - 在路径栏输入 `~` 或 `~/...` 会解析到远程 home，不再报 `No such file`。
- 更清晰的上传权限失败：
  - 拖拽/上传到不可写目录时直接报 `Permission denied`，不再静默改道 staging。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- 本地 Windows 免安装包已验证。

## v0.1.36 (2026-06-29)

发布类型：稳定版

### 主要变化

- 更新检查可靠性：
  - 打包应用现在直接从 GitHub Releases 的 `latest/download/latest.yml` 读取更新元数据，避免 GitHub API rate limit 和旧 API 响应导致的误判。
  - 手动点击 `Check for Updates` 现在应该能更可靠地识别最新发布的安装包。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。

## v0.1.35 (2026-06-29)

发布类型：稳定版

### 主要变化

- 终端全屏编辑器闪烁修复：
  - `nano`、`crontab -e` 等 alternate-screen 工具不再触发编辑器聚焦布局的拉伸 / 缩回循环。
  - 修复闪烁后，编辑器聚焦的主题、排版、光标和全屏布局仍会正常生效。
  - 终端渲染迁移到 scoped xterm 包，并在可用时使用 WebGL 渲染；GPU 上下文不可用或丢失时会安全回退到 DOM 渲染。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- `pnpm run smoke:ui` 已通过（50/50）。
- WSL 环境中的 `nano` / `crontab -e` 手动验证已通过。

## v0.1.34 (2026-06-28)

发布类型：稳定版

### 主要变化

- 渲染层性能优化：
  - 启动更快：较重的弹窗（设置、Server Health 详情、新建会话、会话模板管理）改为按需加载，并对渲染产物分包以消除循环依赖 chunk，减小首屏体积。
  - 长列表更流畅：Retry Center 和命令历史管理器改为虚拟化渲染行，SFTP 与会话列表行做了 memo 化，避免无谓的重渲染。
  - 传输过程更顺滑：高频的 SFTP 传输进度更新现在按动画帧合并，状态变化与终止态仍会立即刷新。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- `pnpm run smoke:ui` 已通过（50/50）。

## v0.1.33 (2026-06-28)

发布类型：稳定版

### 主要变化

- 工作台面板体验优化：
  - SFTP Details 视图中的修改时间现在会跟随应用界面语言显示。
  - SFTP Details 视图为文件名保留可用的最小宽度，并在侧栏较窄时支持横向滚动。
  - Transfers 面板在没有活跃传输任务时会保持更紧凑的高度。
  - 首次使用引导现在更清楚地提示导入主机、测试连接、打开终端 + SFTP 的路径。
  - Server Health 刷新时会保留已有数据，并用更轻量的刷新状态提示替代面板跳动。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。

## v0.1.31 (2026-06-04)

发布类型：稳定版

### 主要变化

- 重新整理了公开产品定位，强调 TermDock 是面向个人开发者和小团队的本地优先 SSH + SFTP 工作台。
- README 和 GitHub Release 文案移除了过期的“暂无应用内自动更新”描述，因为打包版本已经支持自动更新。
- 补充了更明确的下载指引，帮助用户更快判断该下载哪个 Windows 或 macOS 安装包。
- 把 README、产品记录、进度/任务摘要和 release 页面模板重新对齐到当前发布基线。

### 验证

- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。

## v0.1.30 (2026-06-03)

发布类型：稳定热修复

### 主要变化

- 修复打包应用在自动更新模块启动时崩溃的问题。
- `electron-updater` 现在通过兼容 CommonJS 的默认导入读取 `autoUpdater`，匹配 Electron 打包后的 ESM loader 行为。
- 自动更新专项检查现在会拒绝不兼容的 named import 写法，避免该启动崩溃路径再次发布。

### 验证

- `pnpm run test:main-auto-update` 已通过。
- `pnpm run build:main` 已通过。

## v0.1.29 (2026-06-02)

发布类型：稳定版

### 主要变化

- 自动更新支持：
  - 打包后的 TermDock 启动后会检查 GitHub Releases 上的新版本。
  - 发现新版本后会在后台下载，下载完成后提示用户是否立即重启安装。
  - 开发模式、smoke 运行和显式禁用自动更新的运行不会触发更新检查。
- 发布流程现在会把 `latest.yml` 等 electron-updater 元数据文件和安装包、blockmap 一起上传。

### 验证

- `pnpm run test:main-auto-update` 已通过。
- `pnpm run test:main-single-instance` 已通过。
- `pnpm run typecheck` 已通过。
- `pnpm run build` 已通过。
- `pnpm exec electron-builder --win nsis zip --publish never --config.win.signAndEditExecutable=false` 已通过，并生成了 `latest.yml`。

## v0.1.28 (2026-06-02)

鍙戝竷绫诲瀷锛氱ǔ瀹氱増

### 涓昏鍙樺寲

- 鍗曞疄渚嬪簲鐢ㄤ繚鎶わ細
  - 閲嶅鍚姩 TermDock 鏃讹紝鐜板湪浼氭仮澶嶅苟聚焦宸叉湁绐楀彛锛屼笉鍐嶆墦寮€绗簩涓簲鐢ㄥ疄渚?
  - 鏃犳硶鑾峰彇鍗曞疄渚嬮攣鐨勮繘绋嬩細鍦ㄥ垱寤虹獥鍙ｅ墠閫€鍑?
- Smoke 鑷姩鍖栨敹灏惧姞鍥猴細
  - Electron smoke 鍦ㄤ紭闆呭叧闂秴鏃跺悗浼氬己鍒剁粨鏉熸祴璇曞惎鍔ㄧ殑 Electron 杩涚▼
  - 鏂板 main process 鍗曞疄渚嬩繚鎶ょ殑閽堝鎬у洖褰掓鏌?

### 楠岃瘉

- `pnpm run test:main-single-instance` 閫氳繃銆?
- `pnpm run typecheck` 閫氳繃銆?
- `pnpm run build` 閫氳繃銆?
- `pnpm run smoke:ui` 閫氳繃锛岀粨鏋滀负 `PASS 50 / FAIL 0 / SKIP 0`锛岃 `artifacts/smoke/2026-06-02T08-48-20-888Z/summary.json`銆?

## v0.1.27 (2026-05-20)

发布类型：稳定版

### 主要变化

- 新增加密会话迁移：
  - 新增 `Export Encrypted Migration...` 和 `Import Encrypted Migration...`
  - 支持带口令保护的 `.tdmigration`，可包含已保存密码、私钥口令，以及可选的私钥文件内容
  - 嵌入的私钥文件会恢复到 TermDock 自己的 app data 目录，不会覆盖源机器路径
  - 导入预览可以先解密、先检查内容，再决定是否真正写入恢复后的密钥文件
- 刷新 editor-workbench UI：
  - topbar、侧栏、terminal stage、transfer dock、modal chrome 统一成更扁平的代码编辑器工作台语言
  - SFTP explorer 现在支持持久化的 `Compact` / `Details` 双视图
  - 右侧 inspector 支持可折叠 command history，以及窄宽度下的 `Sessions` / `Health` / `History` tabs
  - 英文 / 简体中文覆盖继续扩展到了 settings、dialogs、context menus、command history、retry center、operation center 和 diagnostics
- 强化 renderer 可维护性和启动结构：
  - 大块 renderer 区域被拆成更清晰的 hooks、props builders、modal hosts 和 workbench shell 分层
  - renderer bundle 现在拆成 workbench / settings / terminal 等独立 chunk，不再由一个超大的主包承担
  - `App.tsx` 现在更接近总装层，负责组装 workbench、dialogs、overlays、settings 和 transfer UI
- 提升发版信心：
  - encrypted migration 已有针对性测试覆盖
  - smoke 自动化现在覆盖 encrypted migration 可见性、workbench UI、live SSH/SFTP、remote-open-file 冲突流程、retry/operation center 和 diagnostics capture

### 验证

- `pnpm run typecheck` 通过。
- `pnpm run build` 通过。
- `pnpm run smoke:ui` 通过，结果为 `PASS 50 / FAIL 0 / SKIP 0`，见 `artifacts/smoke/2026-05-20T02-46-53-664Z/summary.json`。

## v0.1.26 (2026-05-14)

发布类型：稳定候选版

### 主要变化

- SSH config 导入打磨：
  - 导入预览现在会在写入前显示新增会话数、重复目标数、私钥会话数、目标分组和重复处理策略。
  - 选择重复处理策略时会展示完整导入计划，用户能更清楚地选择跳过、覆盖或创建重命名副本。
  - SSH config 和会话 JSON 导入成功后，现在可以立即打开第一个导入的会话。
  - `IdentityFile` 解析现在会展开常见 OpenSSH token，例如 `%d`、`%u`、`%r`、`%h`、`%n`、`%p` 和 `%%`。
  - 导入预览现在会提示展开后的 `IdentityFile` 路径在当前机器上不存在或不是普通文件。
  - 导入预览现在会对常见暂不支持的 OpenSSH 指令给出 warning，例如 `ProxyJump`、`ProxyCommand`、`LocalForward`、`RemoteForward`、`DynamicForward`、`CertificateFile` 或 `IdentitiesOnly`，提醒导入后手动处理。
- 首次连接诊断：
  - SSH 连接和测试连接失败时，现在会针对常见认证、私钥文件、DNS、端口、超时、网络、host key、握手和远端关闭错误显示更清晰的原因、下一步建议和原始错误。
- 文档：
  - 新增英文 / 简体中文配套 SSH 配置导入指南，并从 README 和文档索引链接。
  - 新增英文 / 简体中文 SSH 连接故障排查指南，覆盖首次连接失败场景。

### 验证

- Type check 通过：`pnpm run typecheck`
- Build 通过：`pnpm run build`
- 最新 workspace smoke 通过：`PASS 48 / FAIL 0 / SKIP 0`
- 最新 workspace smoke artifact：`artifacts/smoke/2026-05-14T06-14-31-419Z/summary.json`

## v0.1.25 (2026-05-13)

发布类型：稳定候选版

### 主要变化

- 首次启动会话引导：
  - 空工作区现在会在 Sessions Inspector 中显示紧凑的新用户引导卡片。
  - 引导动作可直接进入 `Import SSH Config`、`New Session` 和 `Security Notes`。
  - 关闭状态会保存在本地，避免引导卡片反复出现。
- 简体中文打磨：
  - 补充首次启动引导卡片和安全说明弹窗的中文翻译。

### 验证

- Type check 通过：`pnpm run typecheck`
- Build 通过：`pnpm run build`
- 最新 workspace smoke 通过：`PASS 47 / FAIL 0 / SKIP 0`
- 最新 workspace smoke artifact：`artifacts/smoke/2026-05-12T14-10-00-910Z/summary.json`

## v0.1.24 (2026-05-11)

发布类型：稳定版

### 主要变化

- 右侧 Inspector 密度优化：
  - 移除右栏中的选中会话详情，让面板聚焦当前活动会话、服务器健康和最近命令历史。
  - Inspector 中命令历史默认显示最近 5 条，完整管理器仍可打开。
  - 服务器健康在右栏保持紧凑，并通过独立详情弹窗展示完整信息。
- 服务器健康详情升级：
  - 详情弹窗增加 `Overview`、`Disk`、`Network`、`Processes`、`Services` tabs。
  - Overview 增加 OS/kernel/architecture、CPU cores、load per core、free/cache/buffer memory、Swap 和采集时间。
  - Disk 展示挂载文件系统、类型、已用/可用/总量、使用率和 inode 使用率。
  - Network 展示接口 RX/TX、错误数和 dropped packets。
  - Processes 展示 CPU 和内存占用较高的进程。
  - Failed services 增加 load/active/sub 状态和服务描述。
- SFTP Explorer 紧凑布局修复：
  - Compact 模式优先显示文件和文件夹名称，只保留类型点、大小和文件夹标记。
  - permission、owner、group、link 等元信息保留在 Details 模式。
- 简体中文打磨：
  - 补充新的服务器健康 tabs、表格标签、状态标签和 SFTP 文件夹标记翻译。

### 验证

- Type check 通过：`pnpm run typecheck`
- Build 通过：`pnpm run build`
- 最新 workspace smoke 通过：`PASS 47 / FAIL 0 / SKIP 0`
- 最新 workspace smoke artifact：`artifacts/smoke/2026-05-11T13-10-47-081Z/summary.json`
- 最新 packaged smoke 通过：`PASS 47 / FAIL 0 / SKIP 0`
- 最新 packaged smoke artifact：`artifacts/smoke/2026-05-11T03-40-28-692Z/summary.json`
- 手动服务器健康 tabs 截图：`artifacts/manual-server-health-tabs/2026-05-11T02-16-53-783Z/disk-tab.png`
- 手动简体中文服务器健康截图：`artifacts/manual-zh-server-health-tabs/2026-05-11T03-37-24-976Z/zh-disk-tab.png`
- 手动 SFTP compact 截图：`artifacts/manual-sftp-compact/2026-05-11T01-43-53-116Z/sftp-compact.png`
- 本地 `dist:mac:x64` 产出了 ZIP，但当前 macOS 12 主机上的 DMG 创建失败，因为 electron-builder 下载的 `dmgbuild` runtime 需要 `_mkfifoat`；带 tag 的 GitHub Actions release build 在 macOS 14 上运行。

## v0.1.23 (2026-05-10)

发布类型：稳定版

### 主要变化

- Editor workbench UI 刷新：
  - 主界面更接近深色代码编辑器工作台，而不是堆叠式运维 dashboard。
  - SFTP 视觉上进入 Explorer rail；sessions、server health、command history 组成 Inspector rail。
  - terminal tabs/stage 和 transfer dock 重新设计，让终端保持主视觉，传输区成为底部工作台面板。
  - settings 和 manager modal chrome 与紧凑工作台语言保持一致。
- 简体中文界面基线：
  - `Settings > Workspace` 增加持久化语言选择器，支持 English 和 Simplified Chinese。
  - 简体中文覆盖 settings、workbench chrome、dialogs、context menus、terminal errors、port forwarding、diagnostics、hotkeys、snippets、Operation Center、Retry Center、Command History Manager 和 Safety settings。
  - DOM localization 通过 `MutationObserver` / `requestAnimationFrame` 批处理，避免每次 render 后全量扫描。
- Renderer 模块拆分：
  - settings modal shell/sections、command snippet manager、workbench modals、persisted workbench UI preferences 从 `App.tsx` 拆出。
  - workbench shell 和 terminal CSS 从 root stylesheet 拆出。
- 侧栏可用性打磨：
  - SFTP Explorer view mode 持久化为 `Compact` 或 `Details`。
  - command history 可在右侧 Inspector 中折叠。
  - 窄宽度下右侧 Inspector 提供 `Sessions` / `Health` / `History` tabs。
- 命令历史和细节修复：
  - 长命令历史捕获会回看更多换行 terminal rows。
  - 存储的命令历史保留更长命令后再截断。
  - 移除右侧 Inspector 选中详情，提高有效信息密度。
  - 应用图标从更紧凑源裁切重新生成。
  - Settings 滚动更顺，因为 settings modal 不再使用实时全屏 backdrop blur。

### 验证

- Post-refactor type check 通过：`pnpm run typecheck`
- Post-refactor build 通过：`pnpm run build`
- Post-refactor workspace smoke 通过：`PASS 45 / FAIL 0 / SKIP 0`
- Post-refactor packaged smoke 通过：`PASS 45 / FAIL 0 / SKIP 0`
- 最新多语言 workspace smoke 通过：`PASS 47 / FAIL 0 / SKIP 0`
- 最新多语言 workspace smoke artifact：`artifacts/smoke/2026-05-10T14-23-35-255Z/summary.json`
- 最新 packaged smoke artifact：`artifacts/smoke/2026-05-09T13-44-46-628Z/summary.json`

## 历史版本索引

英文版 `RELEASE_NOTES.md` 保留了 v0.1.22 及更早版本的完整逐条历史。中文维护版从当前公开推广版本开始同步记录详细内容，后续 release 会保持中英文同时更新。
