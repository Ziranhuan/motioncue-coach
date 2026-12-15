# MotionCue 动见

用一段侧面视频复盘立定跳远。五幅动作图展示前摆、后摆、起跳、腾空和落地时的姿态，点击图形可回到实拍画面。训练报告把观察结果、一次练习和复拍要点放在同一页。

[打开回放](https://ziranhuan.github.io/motioncue-coach/) · [查看示例训练报告](https://ziranhuan.github.io/motioncue-coach/#report)

## 本机演示

在 Windows 上安装 Python 3 后双击 `start-demo.cmd`，或在项目根目录运行 `python tools/serve_demo.py --open`。所有网页资源均在 `docs` 内，无需在线模型接口。GitHub Pages 的发布源为 `main` 分支的 `/docs`。

## 体验流程

1. 在动作分析页切换样例、慢放或拖动角度曲线。键盘左右键可切换分析帧。
2. 打开训练报告，在膝、髋、肘之间切换，点击动作图回到原视频。练习清单可在本次浏览中勾选，PNG 报告可供分享。
3. 导入一段 0.6 至 30 秒的侧面视频，尽量保持全身清晰、双脚可见。建议使用 MP4（H.264）。视频在当前设备上分析。勾选本机保留后，原视频和关键点写入此浏览器的 IndexedDB，可在训练记录中删除。

## 测量与建议

示例来自 [SmartLeap](https://github.com/zxx3312/SmartLeap) 的两段裁切视频及其配套归一化坐标，示例关键帧经人工选取。个人导入视频由浏览器内的 MediaPipe Pose Landmarker Lite 重新识别，每段最多取 450 个采样点。髋、足和腕部轨迹用于估计跳跃阶段，所以重新导入示例也可能得到不同结果。

动作图展示单侧二维角度。可读帧占比表示所选侧能计算髋、膝角度的样本占比。练习主题依据角度变化和可见性规则选择，训练量为可调整的示例。关键点不足时提示补拍。工具不测量跳跃距离，不用于正式评级或医学判断。

## 资源

- [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js) 0.10.21，模型为 Pose Landmarker Lite float16 v1。[许可文本](docs/vendor/MEDIAPIPE-LICENSE.txt)
- [Lucide](https://lucide.dev/) 0.468.0。[许可文本](docs/vendor/LUCIDE-LICENSE.txt)
- Barlow 拉丁字体。[许可文本](docs/fonts/LICENSE.txt)
