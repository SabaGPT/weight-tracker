# 体重反馈控制器

中文 | [English](README.md)

一个极简体重追踪 PWA。早晨体重是主记录，晚上体重可选，用来观察早晨趋势和“昨晚到今早”的夜间回落。

## 在线地址

GitHub 仓库：

```text
https://github.com/SabaGPT/weight-tracker
```

GitHub Pages 应用地址：

```text
https://sabagpt.github.io/weight-tracker/
```

如果 Pages 还没有启用，请在仓库设置里打开：

```text
Settings -> Pages -> Build and deployment -> Deploy from a branch
Branch: main
Folder: / (root)
```

## 安装

iPhone：

1. 用 Safari 打开 `https://sabagpt.github.io/weight-tracker/`
2. 点底部分享按钮
3. 选择“添加到主屏幕”

Android：

1. 用 Chrome 打开 `https://sabagpt.github.io/weight-tracker/`
2. 点右上角菜单
3. 选择“安装应用”或“添加到主屏幕”

电脑：

1. 用 Chrome 或 Edge 打开 `https://sabagpt.github.io/weight-tracker/`
2. 点击地址栏右侧的安装入口

## 功能

- 早晨体重作为每日主记录
- 可选记录晚上体重
- 夜间回落：前一晚体重减去第二天早晨体重
- 默认目标体重：55 kg
- 自动判断正常日、收紧日、纠偏日、恢复日
- 显示比昨天早晨、夜间回落、3 日趋势、目标差距
- 最近 14 个早晚测量点折线图
- 每个图表点直接显示体重数值
- 点击或悬停图表点时显示日期、时间和体重
- 可从设置弹窗导出 JSON 数据备份
- 可导入 JSON 备份，或粘贴历史早晨体重
- 支持安装到手机主屏幕
- 支持离线打开

## 说明

夜间回落只是趋势观察，不是精确代谢检测。日常体重变化会受水分、盐分、碳水、消化、排便、睡眠、经期等因素影响。

## 数据隐私

所有记录都保存在当前设备浏览器的本地存储里。应用不会把体重数据上传到服务器，也不会自动同步到其他设备。

如果换手机、清理浏览器数据、切换浏览器，历史记录不会自动带过去。

换设备或清理浏览器数据前，先用“设置 -> 导出数据备份”下载 JSON 备份文件。之后可以用“设置 -> 导入历史数据”导回。

旧版只有早晨体重的数据，可以按每行一条粘贴：

```text
2026-06-01,55.8
2026-06-02,55.6
2026-06-03,55.7
```

也可以加第三列时间：

```text
2026-06-01,55.8,07:10
```

## 本地预览

在项目目录运行：

```powershell
python -m http.server 8080 --bind 0.0.0.0
```

然后打开：

```text
http://127.0.0.1:8080
```

手机临时测试时，把电脑和手机连到同一个 Wi-Fi，再用手机访问：

```text
http://电脑局域网IP:8080
```

正式安装建议使用 GitHub Pages 的 HTTPS 地址。
