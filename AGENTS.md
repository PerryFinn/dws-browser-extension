# Repository Guidelines

## 经验教训

- 遇到含义不直观的设置项时，要在标题旁提供问号提示，用具体例子说明开启效果和关闭行为，并确保查看提示不会切换开关。
- 遇到新增可选的页面显示增强功能时，要同时提供设置页开关，并明确默认值与关闭后的恢复行为。
- `src/style.css` 中 `@plugin "daisyui"` 会将 `--border` 覆盖为 `1px`，导致 `border-border` / `ring-border` 失效并退化为 `currentColor`；新增界面边框优先使用 `border-input` / `ring-input` 或显式色阶类（如 `border-zinc-200`）。

## 项目结构与模块组织

本仓库是基于 WXT 的浏览器扩展，技术栈为 React + TypeScript。

- `src/entrypoints`：WXT 入口（background、popup、options、content scripts）。
- `src/background`：后台业务逻辑与消息处理（`messages/*`）。
- `src/contents`：内容脚本组件与页面内覆盖层逻辑。
- `src/popup`：扩展弹窗；`src/options`：选项页应用（TanStack Router，含生成文件 `routeTree.gen.ts`）。
- `src/components`：共享组件（`ui`、`catalyst-ui-kit`、`complex-ui`）。
- `src/utils`、`src/services`、`src/storages`：工具函数、服务调用与存储封装。
- `assets`：静态资源；`scripts`：构建/上传脚本；`docs`：工程文档。

### 组件开发与组件博物馆

- 临时开发或复刻组件统一放在 `src/options/routes/lab/-canvas.tsx`（仅 `import.meta.env.DEV` 可见且不进入生产包），拆分草稿放在同级 `-wip/` 目录。
- 完成后迁入 `src/components/complex-ui/`，同步在 `src/options/routes/museum/-registry.ts` 注册，并补充 `-demos/` 懒加载演示（资源需离线自包含，不依赖外链）与 `-components/exhibit-cover.tsx` 纯静态封面，同时恢复 `-canvas.tsx` 并清理 `-wip/`。
- `tests/options/museum-registry.test.ts` 会校验 `src/components/complex-ui/` 与博物馆注册表一一对应；在 `complex-ui/` 新增组件时需一并注册。

## 构建、测试与开发命令

- `pnpm dev`：并行启动 `tsr watch` 与 `wxt dev`，用于本地开发。
- `pnpm lint`：执行 Biome 检查并自动修复格式与部分规则问题。
- `pnpm check:types`：执行 TypeScript 类型检查（不产出构建文件）。
- `pnpm test`：使用 Vitest 执行 `tests/**/*.test.ts(x)`。
- `pnpm verify`：执行基础校验（当前为 `pnpm lint && pnpm check:types && pnpm test`）。
- `pnpm build-zip`：生成路由产物并输出 zip 包到 `build/`。
- `pnpm build`：执行 `scripts/build-upload.ts`（构建并上传 CDN），仅在发布场景使用。
- `pnpm package`：通过 WXT 打包扩展。
- `pnpm changeset`：创建版本变更记录（写入 `.changeset/*.md`）。
- `pnpm changeset version`：根据 changeset 更新版本号并写入 `CHANGELOG.md`。
- `pnpm changeset status`：查看待发布的变更摘要。

## 任务完成标准

在完成代码变更（新增/修改/重构等）后，无需运行 `pnpm dev`，通常已手动开启，但**必须**运行 `pnpm run verify` 确保代码质量与规范；若有错误，修复后再次执行 `pnpm run verify`。

## 代码风格与命名规范

- 使用 TypeScript，2 空格缩进，分号，双引号，行宽上限 120。
- 以 `biome.jsonc` 为主规范；Prettier 用于导入排序。
- 文件名优先使用 kebab-case，例如 `copy-btn.tsx`、`getActiveTab.ts`。
- 路径处理优先使用 `pathe`，不要新增 `node:path` 用法。
- TanStack 路由文件遵循约定命名，如 `__root.tsx`、`$postId.tsx`。
- `src/options/routes/` 下的非路由辅助文件/目录以 `-` 开头（与 `tsr.config.json` 一致）。
- 不要手动编辑生成文件（如 `src/options/routeTree.gen.ts`）；未启动 `pnpm dev` 时，增删改路由文件后需运行 `pnpm exec tsr generate` 重新生成（`pnpm verify` 不会自动刷新路由树）。

## 测试指南

- PR 最低验证要求：运行 `pnpm verify`，并手动冒烟验证 popup/options/content-script 关键路径。
- 测试文件统一放在仓库顶层 `tests/`；业务代码按 `src/` 镜像目录组织，例如 `tests/popup/generic/*.test.ts`。
- `scripts/*` 的测试放在 `tests/scripts/`，不要放在 `scripts/` 目录内。
- 不要把 `*.test.ts` 或 `*.test.tsx` 放在 `src/` 内，尤其是 `src/background/messages`、`src/contents`、`src/options/routes` 这类约定式入口目录。

## Changeset 版本变更流程

- 用户可感知变更（`feat`、行为变更的 `fix`）提交 PR 时，需新增 changeset 文件。
- 执行 `pnpm changeset`，按提示选择包与版本级别（通常为 `patch`）。
- 合并前确认 `.changeset/*.md` 已提交；发布前执行 `pnpm changeset version` 生成最终版本与日志。
- 示例流程：`pnpm changeset` → `pnpm verify` → 提交 PR → 发布前 `pnpm changeset version`。

## 提交与 Pull Request 规范

- 提交信息建议沿用现有风格：`feat:`、`fix:`、`refactor:`、`chore:` + 简洁摘要。
- 除技术术语外，提交信息优先使用简体中文。
- 保持提交原子性，避免把重构与功能改动混在同一提交中。
- PR 需包含：变更说明、影响范围/风险、手动验证步骤；涉及 UI 变更需附截图或录屏。
- 建议在发起 PR 前执行 `pnpm verify`，并在描述中注明验证结果。
- 面向版本发布或用户可感知变更时，补充 `.changeset/*.md`（见上方 Changeset 流程）。

## 安全与配置提示

- 扩展权限较宽（如 `<all_urls>`、`webRequest`、`downloads`），新增权限必须说明必要性。
- 禁止提交密钥、令牌或未审查的内部地址。
- 运行 `scripts/upload-*` 前先确认上传目标路径和环境，避免误传生产资源。

## 语言规范

除技术术语外，优先使用简体中文
