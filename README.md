# Azuimis skill repo

这里收录可以单独安装的 Agent 技能。每个技能放在 `skills/<名称>/` 下，自带操作说明、参考资料和必要脚本。

| 技能 | 用途 | 开始使用 |
| --- | --- | --- |
| [今晚这杯](skills/tonights-glass/SKILL.md) | 把同日史事、短诗和一杯酒写成中文公众号短文，支持内置出图或只写提示词，生成深浅色预览并提前备稿 | [安装](#安装今晚这杯) · [使用](#开始备稿) |

## 今晚这杯

**一个日子，一件旧事，一句诗，一杯酒。** 让读者看完文章，既记住一件只属于这一天的小事，也能说清杯中的一种味道从何而来。

- **按日期选题**　核对史料、诗作与酒款来源。用同一个动作或物件串起开头和结尾，标题采用「M月D日｜今晚这杯，…」。
- **排成短文**　透明日期题头、宋体诗句、半透明高亮、手绘酒品图，以及按酒款气质从风格池（厚涂油画、夜间直闪、莫兰迪哑光静物、深夜 800T 胶片）挑选的独立封面。导出可复制的 HTML、浅色及深色手机预览。微信客户端自行处理颜色，请以手机实机为准。
- **提前备稿**　按日期范围对照工作区和微信草稿箱，跳过同日稿件。每篇单独保存，写入后回读核对。只存草稿，保留人工审核和发表环节。

### 两种配图方式

| 选择 | Agent 做什么 | 你会拿到什么 |
| --- | --- | --- |
| 内置出图 | 主模型先为封面和正文分别构思画面，再调用可用的生图工具并检查结果 | 两幅独立的 PNG 和对应的提示词 |
| 只给提示词 | 主模型写两段可单独复制到任意文生图工具的描述，不调用生图服务 | 一份文稿和 `artwork.txt`，等你回传图片后接着排版 |

选题、写稿和提示词可以单独使用。没有绘图能力的 Agent 也可以走第二种流程。详见[出图模式与提示词示例](skills/tonights-glass/references/art.md)。只在需要连接草稿箱时配置微信凭据。

## 安装今晚这杯

任选以下一种方式。安装技能后，在下一轮对话中使用 `$tonights-glass`。若列表尚未刷新，请新开会话或重启客户端。

### 交给 Agent 安装

在 Codex 对话框中发送下面这一行。它是给 Agent 的指令，直接粘贴到对话框即可。

```text
$skill-installer install https://github.com/azuimi/Azuimis-skill-repo/tree/main/skills/tonights-glass
```

其他支持 Agent Skills 的客户端，可以让 Agent 从上面的目录安装，或使用 [Skills CLI](https://github.com/vercel-labs/skills)。这里以 Claude Code 为例。

```bash
npx skills add azuimi/Azuimis-skill-repo --skill tonights-glass --agent claude-code --global
```

### 手动安装

在 macOS 或 Linux 终端运行以下命令。示例安装到 Codex 的个人技能目录。若已有同名技能，命令会停下，避免覆盖你的修改。

```bash
(
  set -eu
  dest="${CODEX_HOME:-$HOME/.codex}/skills/tonights-glass"
  [ ! -e "$dest" ] && [ ! -L "$dest" ] || { echo "目标目录已存在"; exit 1; }
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  git clone --depth 1 https://github.com/azuimi/Azuimis-skill-repo.git "$tmp/repo"
  mkdir -p "$(dirname "$dest")"
  cp -R "$tmp/repo/skills/tonights-glass" "$dest"
  test -f "$dest/SKILL.md"
)
```

### 准备排版环境

本地排版使用 Node.js 22.12 或更新版本、npm、可用的中文字体和 Chrome、Edge 或 Chromium。以下命令仅安装排版依赖，不会打开微信公众号。也可以让 Agent 参照本节完成。

```bash
npm install --prefix "$HOME/.local/share/tonights-glass" --no-save --ignore-scripts playwright-core@1.66.1 pngjs@7.0.0
```

- 浏览器安装在非默认位置时，设置 `TONIGHTS_GLASS_BROWSER` 指向浏览器可执行文件。
- 可选用自己有权使用的 Bookerly 字体，设置 `BOOKERLY_FONT` 指向 TTF 文件，或放在 `~/.local/share/tonights-glass/Bookerly-Regular.ttf`。缺少时回退到系统衬线字体。仓库不随附字体文件。
- macOS 可用系统自带的 `sips` 处理超限图片的临时副本。其他平台请预先准备小于 1 MB 的正文图和小于 10 MB 的封面，详见[正文图片](https://developers.weixin.qq.com/doc/subscription/api/material/permanent/api_uploadimage.html)和[永久素材](https://developers.weixin.qq.com/doc/subscription/api/material/permanent/api_addmaterial.html)说明。

## 开始备稿

单独新建一个存放文章的工作目录，在该目录的对话里选用下列指令。将日期替换成计划刊发日。

```text
用 $tonights-glass 为 2030 年 4 月 9 日准备三个选题，附原始出处，暂时不写稿。

用 $tonights-glass 把第二个选题写成短文，用内置工具按酒款风格出封面、配简洁手绘酒品图，给我看深浅两版。

用 $tonights-glass 只写两段生图提示词，给我拿去别的模型生成。不要出图或上传。

用 $tonights-glass 接着处理上次的稿子。这是封面和正文图，保留原文排版，先在本地预览。

用 $tonights-glass 检查 2030 年 4 月 9 日至 11 日的存稿，只补缺少的日期，逐篇存入微信草稿箱，不发表。
```

每期放在独立的 `YYYY-MM-DD/` 目录。详见[文稿格式与绘图方向](skills/tonights-glass/references/issue.md)及[备稿操作](skills/tonights-glass/references/drafts.md)。

### 可选的微信连接

在[微信开发者平台](https://developers.weixin.qq.com/platform/)核对公众号开发权限和 API IP 白名单。按[官方说明](https://developers.weixin.qq.com/doc/subscription/guide/dev/api/)准备自己的 AppID 和 AppSecret。可在本人终端按提示隐藏输入，也可通过凭据管理器提供环境变量 `WECHAT_MP_APPID` 与 `WECHAT_MP_APPSECRET`。请勿把密钥贴到对话里，或写入稿件、Git 仓库和终端命令参数。

下列示例采用 Codex 的安装位置。在稿件目录运行，先做本地检查和只读查询。

```bash
S="${CODEX_HOME:-$HOME/.codex}/skills/tonights-glass"
node "$S/scripts/render.mjs" 2030-04-09
node "$S/scripts/wechat-draft.mjs" 2030-04-09
node "$S/scripts/wechat-draft.mjs" --plan 2030-04-09 2030-04-11
```

正文图片需小于 1 MB。macOS 自动处理超限图片的临时副本。需要上传时再单独执行下一条。它会上传两张正文图、创建封面素材并在[微信草稿箱](https://developers.weixin.qq.com/doc/subscription/api/draftbox/draftmanage/api_draft_add.html)存入一篇图文。

```bash
node "$S/scripts/wechat-draft.mjs" 2030-04-09 --push
```

遇到超时，先用 `--verify` 代替 `--push` 查询原稿。月日相同、年份不同的稿件需要人工核对。发布前请核实事实、素材使用权和[微信公众平台的创作来源要求](https://mp.weixin.qq.com/mp/opshowpage?action=newoplaw)。
