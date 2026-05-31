# 体重反馈控制器

这是一个静态 PWA。部署到 HTTPS 后，可以在 iPhone、Android、Windows 和 Mac 上从浏览器安装使用。

## GitHub Pages 部署

1. 在 GitHub 新建空仓库，例如 `weight-tracker`。
2. 在本地添加远程仓库：

```powershell
git remote add origin https://github.com/<你的用户名>/weight-tracker.git
```

3. 推送到 GitHub：

```powershell
git branch -M main
git push -u origin main
```

4. 在 GitHub 仓库打开：

```text
Settings -> Pages -> Build and deployment -> Deploy from a branch
```

5. 选择：

```text
Branch: main
Folder: / (root)
```

保存后，访问：

```text
https://<你的用户名>.github.io/weight-tracker/
```

手机打开这个 HTTPS 地址后即可安装。

## 临时局域网使用

手机不能直接打开电脑上的 `D:\` 文件。把电脑和手机连到同一个 Wi-Fi 后，在这个目录运行：

```powershell
python -m http.server 8080 --bind 0.0.0.0
```

然后在 iPhone Safari 打开：

```text
http://电脑局域网IP:8080
```

局域网 HTTP 适合测试。不同手机浏览器可能不会把 HTTP 页面当成完整可安装应用。

## 正式安装使用

把整个 `project/weight-tracker` 目录部署到任意静态网站服务，并开启 HTTPS，例如：

- GitHub Pages
- Cloudflare Pages
- Netlify
- Vercel 静态部署
- 自己的 HTTPS 服务器

部署后：

- iPhone：用 Safari 打开 HTTPS 地址，点分享按钮，选择“添加到主屏幕”。
- Android：用 Chrome 打开 HTTPS 地址，点菜单里的“安装应用”或“添加到主屏幕”。
- 电脑：用 Chrome 或 Edge 打开 HTTPS 地址，点地址栏右侧的安装入口。

数据保存在当前设备浏览器的本地存储里，不会自动同步到其他设备。
