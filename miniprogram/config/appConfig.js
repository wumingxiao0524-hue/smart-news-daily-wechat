/**
 * 小程序开源版核心配置文件
 *
 * 使用说明：
 * 1. 在微信开发者工具中开通云开发，并创建云环境。
 * 2. 将 cloudEnvId 修改为你自己的云环境 ID。
 * 3. 如需更换 AI 模型，只修改 ai.primary / ai.fallbacks 即可。
 *
 * 注意：不要把自己的密钥、后台账号密码等敏感信息写进前端代码。
 * 本项目使用 wx.cloud.extend.AI，调用凭证由微信云开发环境托管。
 */

const appConfig = {
  /**
   * 云开发环境 ID。
   * 示例：cloudEnvId: 'your-env-id'
   * 开源仓库中保持为空，避免提交个人云环境信息。
   */
  cloudEnvId: '',

  ai: {
    /**
     * 默认大模型配置。
     * provider 传给 wx.cloud.extend.AI.createModel(provider)。
     * model 传给 streamText({ data: { model } })。
     */
    primary: {
      provider: 'hunyuan',
      model: 'hunyuan-pro'
    },

    /**
     * 备用模型列表。
     * 当主模型不可用或当前环境没有权限时，会按顺序尝试备用模型。
     */
    fallbacks: [
      {
        provider: 'hunyuan',
        model: 'hunyuan-lite'
      },
      {
        provider: 'hunyuan-exp',
        model: 'hunyuan-lite'
      },
      {
        provider: 'hunyuan-exp',
        model: 'hunyuan-turbos-latest'
      }
    ]
  }
};

module.exports = appConfig;
