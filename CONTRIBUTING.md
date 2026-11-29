# 参与贡献

欢迎报告问题、建议新的光学场景、改进文档或提交代码。光学智研的基本原则是：**大模型负责组织任务和解释，定量结果由程序计算，并附带适用条件**。提交内容请遵守这一原则。

## 报告问题与提出建议

请在 [Issues](https://github.com/KylerGu/optics-lab-open-source/issues) 中选择模板：

- **问题反馈**：计算结果异常、界面错误、助手无响应等。请写明使用场景、复现步骤、输入参数、预期结果与实际结果。
- **新增光学场景或模型**：请写明物理问题、输入参数与单位、适用条件和至少一组可复算案例。

截图、日志和配置中请去掉 API 密钥及个人信息。

## 本地开发

运行环境与启动方式见 [README](README.md#在自己的电脑上运行)，需要 Node.js 22 和 Python 3.13。简要步骤（Windows PowerShell）：

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm ci
$env:OPTICS_PYTHON = (Resolve-Path .\.venv\Scripts\python.exe).Path
npm run dev
```

## 提交前检查

请在本地通过以下检查。每次推送到 `main` 或发起 Pull Request 时，GitHub Actions 也会自动运行前后端测试。

```bash
npm test
npm run build
python -m unittest discover -s backend/tests -v
```

后端测试请使用已安装依赖的虚拟环境中的 Python。带 `--live` 参数的验证脚本会调用真实模型接口并产生费用，运行前请查看脚本说明。

## 新增或修改光学场景

可以参照高斯光束自由传播场景：计算程序见 `backend/scene_gaussian_propagation.py`，测试见 `backend/tests/test_gaussian_propagation_scene.py`，场景的参数、范围与说明登记在 `src/sceneDefinitions.json`。

一个场景至少需要：

1. **输入校验**：参数的单位和取值范围；超出范围时返回明确原因。
2. **适用条件**：写明模型的近似前提（如近轴、理想薄透镜、单色光）；前提不满足时返回失效原因，而不是给出一个看似合理的数字。
3. **可复算案例**：在 `backend/tests/` 中补充测试，至少包含一组可用解析公式或公开资料独立复算的案例。

## 修改 AI 助手

- 定量结果必须来自程序计算，不能让模型自行推导数值后直接作为结论。
- 新增工具时，请定义参数结构与校验，并补充对应测试。
- 不要在提示词、代码或测试数据中写入任何密钥。

## 资料、依赖与许可

- 本仓库自有代码和文档采用 [MIT 许可证](LICENSE)，提交即表示你同意以该许可发布所贡献的内容。
- 新增第三方依赖时，请确认其许可证与再分发要求，并更新 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 引用教材、论文或厂商数据时，只写入公式、参数和出处，不复制原文、图片或 PDF。
- 不要提交 `.env`、API 密钥、模型权重或体积很大的原始录像。
- 使用 AI 工具辅助编写的代码，同样需要本人审阅，并通过上述检查。

## Pull Request

请在说明中写清楚：改了什么、为什么改、如何验证（运行了哪些测试或复算了哪些案例）。如有关联的 Issue，请一并注明。
