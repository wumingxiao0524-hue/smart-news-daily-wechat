# 智闻每日 Smart News Daily

「智闻每日」是一个基于微信原生小程序与微信云开发的 AI 新闻聚合项目。它面向移动端碎片化阅读场景，提供 AI 晨报、新闻搜索、全网热榜、订阅偏好、收藏历史、详情解读和原文跳转等功能。

英文仓库名建议使用：

```text
smart-news-daily-miniprogram
```

## 核心功能

- 首页展示 AI 生成的每日新闻摘要。
- 分类页支持关键词搜索和下拉刷新。
- 热榜页展示全网新闻热度排行。
- 订阅页支持用户自定义关注主题和推送时间。
- 详情页支持 AI 解读、收藏、阅读记录和原文跳转。
- 云函数 `fetchLatestNews` 用于抓取互联网 RSS 新闻源。

## 技术栈

- 微信原生小程序：WXML / WXSS / JavaScript
- 微信云开发：云环境初始化、云函数调用
- AI 能力：`wx.cloud.extend.AI`
- 模型调用方式：`streamText` + `for await...of` 流式读取

## 开源版配置说明

### 1. 配置云开发环境

打开 [miniprogram/config/appConfig.js](miniprogram/config/appConfig.js)，填写自己的云环境 ID：

```js
cloudEnvId: '你的云环境ID'
```

开源仓库中该值默认留空，避免提交个人环境信息。如果留空，微信开发者工具会尝试使用当前项目默认云环境。

### 2. 配置 AI 模型

同样在 [miniprogram/config/appConfig.js](miniprogram/config/appConfig.js) 中修改：

```js
ai: {
  primary: {
    provider: 'hunyuan',
    model: 'hunyuan-pro'
  }
}
```

`primary` 是默认模型，`fallbacks` 是主模型不可用时的备用模型列表。

### 3. 修改 AI 提示词

AI 提示词集中放在 [miniprogram/config/aiPrompts.js](miniprogram/config/aiPrompts.js)：

- `buildHomeDigestPrompt`：首页 AI 晨报提示词。
- `buildArticleInsightPrompt`：详情页 AI 解读提示词。

如果你要调整 AI 输出风格、字数限制或 JSON 格式，优先修改这个文件。

## 云函数

云函数目录：

```text
cloudfunctions/fetchLatestNews
```

部署方式：

1. 在微信开发者工具中右键 `cloudfunctions/fetchLatestNews`。
2. 选择“上传并部署：云端安装依赖”。
3. 部署完成后，在小程序中下拉刷新即可触发新闻同步。

## 本地运行

1. 使用微信开发者工具导入本项目根目录。
2. 如果使用自己的 AppID，请在 `project.config.json` 中替换 `appid`。
3. 在 `miniprogram/config/appConfig.js` 填写云环境 ID。
4. 开通云开发 AI 能力，并确认所选模型有调用权限。
5. 部署 `fetchLatestNews` 云函数。
6. 编译运行。

## 开源注意事项

- 不要提交 `project.private.config.json`。
- 不要把云环境密钥、第三方 API Key、后台账号密码写进前端代码。
- 本项目已经把旧示例大图加入 `packOptions.ignore`，避免无用资源进入小程序包。
- 如果你要彻底减小仓库体积，可以删除 `miniprogram/images` 中未引用的旧示例图片。

## 目录结构

```text
miniprogram/
  config/
    appConfig.js       # 云环境与 AI 模型配置
    aiPrompts.js       # AI 提示词模板
  pages/
    home/              # 首页 AI 晨报
    newsList/          # 分类与搜索
    hotRank/           # 热榜
    subscribe/         # 订阅偏好表单
    mine/              # 我的收藏与历史
    newsDetail/        # 新闻详情与 AI 解读
    original/          # 原文承载页
  utils/
    aiNews.js          # AI 调用封装
    newsStore.js       # 新闻数据、缓存、搜索与热榜逻辑
cloudfunctions/
  fetchLatestNews/     # RSS 新闻抓取云函数
```
