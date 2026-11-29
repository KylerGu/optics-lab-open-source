# 光学智研（optics-lab）验证与评测原始记录

本目录收录《技术报告》第五部分及附录 B2 所引用的 E1—E8 原始核对记录、日志与补充案例（S1），供评审与社区复核。

## 证据索引

| 编号 | 日期 | 内容 | 主要文件 | 对应报告位置 |
|---|---|---|---|---|
| E1 | 2026-10-08 | 高斯数值精度核对（20 组 220 项） | `E1-gaussian-accuracy-2026-10-08/`（`逐项核对.csv`、`comparisons.json`、`验证报告.html`） | 五、4 |
| E2 | 2026-10-08 | 同模型对照实验（10 题各 2 次） | `E2-model-comparison-2026-10-08/`（`完整对比记录.csv`、`最终汇总.json`、首轮与补测响应） | 五、3 |
| E3 | 2026-10-09 | 双路分光全流程人工与平台对照 | `E3-dual-beam-2026-10-09/`（`agent/`、`manual/`、`正式对比报告.html`） | 五、2 |
| E4 | 2026-10-17 | 显微镜探究复用场景计算记录 | `E4-microscope-reuse-2026-10-17/`（`live-20261017-100427.json`、服务日志） | 五、4 |
| E5 | 2026-10-18 | 前后台联动专项检查 | `E5-linkage-checks-2026-10-18/`（`frontend-checks.log`、`backend-checks.log`、`verification.json`） | 附录 B2 |
| E6 | 2026-10-19 | 基准运行包构建与健康核查 | `E6-package-checks-2026-10-19/`（构建与检查日志、`summary.json`、`numeric-summary.json`） | 附录 B2 |
| E7 | 2026-11-25（复测 11 月 15—19 日记录） | 按需规则裁剪与全量自动化回归 | `E7-slimming-regression-2026-11-25/`（`prompt-slimming.txt`、`frontend-tests.log`、`backend-tests.log`、`ENV.txt`） | 五、4 |
| E8 | 2026-11-28 | 开源权重模型 v0.7.0 端到端实测（qwen3.8-27b：E3×3、E4、E2×10） | `E8-open-model-v07-2026-11-28/`（`summary.md`、`summary.json`、`e3_run1..3.json`、`e4_microscope.json`、`e2_platform_10tasks.json`） | 五、5 / 五、6 / 附录 B2 |
| S1 | 2026-10 | 平行光缩束三维光路案例（补充） | `S1-beam-reduction/`（`搭建共享对话记录.txt`、`验证记录_九个位置.txt`、截图） | 四、1 |

## 说明

1. **录像处理**：E3 人工组原始录像（`manual-workflow.mp4`，约 218 MB）与平台组操作录像（`workflow.webm`，约 15 MB）体积较大，未纳入本仓库，改以 `E3-dual-beam-2026-10-09/manual/frames/` 抽帧图片与 `E3-dual-beam-2026-10-09/agent/timing.json` 代替；如评审需要完整视频可另行提供。
2. **脱敏与核查**：公开前已对全部文本、日志与数据文件执行 API 密钥等凭据扫描脱敏与本机绝对路径替换，并对所有 `.json` 文件完成语法解析校验。
3. **E7 复测说明**：`E7-slimming-regression-2026-11-25/` 为 2026 年 11 月 25 日基于 `scripts/measure_prompt_slimming.py` 和全量测试套件复测的结果，提示词裁剪数字与 11 月记录一致；前端 438 项（全部 78 个测试文件）、后台 511 项全部通过，合计 949 项。
4. **本地复核方法**：在仓库根目录配置 Python 与 Node.js 环境后，可执行以下脚本与测试命令复核：
   - 高斯光学数值核对：`python scripts/validate_optics_effect.py`
   - AI 工具对照实验：`python scripts/validate_ai_effect.py`
   - 提示词按需裁剪测算：`python -X utf8 scripts/measure_prompt_slimming.py`
   - 前端全量测试：`npm test`
   - 后台全量测试：`python -m unittest discover -s backend/tests -v`
