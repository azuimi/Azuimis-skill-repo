# 公众号草稿操作

先在稿件工作区执行。S 指向当前技能目录，用绝对路径。通过日期目录选择稿件，运行目录决定库存检查的本地范围。仅使用已明确授权的账号和时间段。

## 查缺与备稿

```bash
node "$S/scripts/wechat-draft.mjs" --check
node "$S/scripts/wechat-draft.mjs" --plan 2030-04-09 2030-04-11
```

两条命令只申请调用凭据、读取草稿列表。日期包含首尾。跨年时给每端填写正确年份。依据月日和「今晚这杯」前缀找同日稿，再对照本地目录。微信标题不带年份，不能从修改时间推断刊发日。后台改过栏目名或日期的稿件可能无法识别，还需查看本地选题记录。不要用缺少同名草稿推断文章一定没发过。

先把范围内本地缺失的内容做完，保留已有文字和插画。对已有同日云端稿直接跳过并报告。批次里每篇是一条草稿，分开上传，逐一验证，不合并成多图文。

## 保存和回读

```bash
node "$S/scripts/wechat-draft.mjs" 2030-04-09
node "$S/scripts/wechat-draft.mjs" 2030-04-09 --check
node "$S/scripts/wechat-draft.mjs" 2030-04-09 --push
node "$S/scripts/wechat-draft.mjs" 2030-04-09 --verify
```

第一条离线核对题头、日期、文字、图片和大小。第二条查重。只有第三条写入，存稿后自动回读。第四条为单独回读，适合复查或恢复中断的批次。每次存稿前判断用户是否要求写入这个日期的微信草稿。只要本地样稿就跳过后三条。凭据只交给命令行本机环境或终端输入，避免显示、转发或保存令牌与后台临时链接。

- 接口不通、凭据错误、白名单拦截或批次某篇写入结果不明时，暂停后续写入，继续能完成的本地工作。已写入的不要回滚。确认结果后再补缺期。
- 请求超时时先用 `--verify` 与 `--plan` 查询，未查明前不重复提交。微信回读可能把图片地址从 src 改为 data-src，网页编辑后可能只返回 thumb_url。回读也检查诗句样式，手机效果仍需预览。
- 用户另行要求改标题时，保留同一条草稿。在更新前读取最新内容和封面裁切，锁定唯一目标。现有 CLI 只负责查重、创建和核验，不能把改名当成新建。需要时查[微信草稿更新接口](https://developers.weixin.qq.com/doc/subscription/api/draftbox/draftmanage/api_draft_update.html)。接口要求带正文，使用云端现稿，特别核对图片、作者、摘要、评论和裁切。若封面 ID 为空，先核实永久素材。样式中的单引号若被编码为 HTML 实体，再提交时可能丢失字体。回读比对成功后同步本地标题，无法安全保留改动时停下。
- 更新当期 readme.md 中的草稿状态和资料依据。未经确认不要把草稿记成已发表。

## 一次性准备

使用 Node.js 22.12 或更新版本、Edge 或 Chrome 和中文字体。按仓库介绍按[排版说明](issue.md)安装 playwright-core 与 pngjs，排版在本地离线进行，浏览器程序可通过 TONIGHTS_GLASS_BROWSER 指定。Bookerly 由使用者自行提供。

在[微信开发者平台](https://developers.weixin.qq.com/platform/)核对目标公众号、主体实名、开发密钥与 API IP 白名单。使用本机环境变量 WECHAT_MP_APPID、WECHAT_MP_APPSECRET，或者在个人终端按提示隐藏输入。若使用 macOS 已有钥匙串绑定，可用 `~/.config/tonights-glass/keychain.json` 指定 service 和相对用户目录的 appIdFile 路径。钥匙串账户名为 AppID，该配置仅提供位置，不存 AppSecret。程序只调用微信官方服务端，未配置凭据仍可产出本地稿。详见[接口说明](https://developers.weixin.qq.com/doc/subscription/guide/dev/api/)与[新增草稿](https://developers.weixin.qq.com/doc/subscription/api/draftbox/draftmanage/api_draft_add.html)。
