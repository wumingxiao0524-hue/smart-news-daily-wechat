// app.js
// 开源版说明：云环境 ID 已移到 config/appConfig.js，避免把个人环境写死在入口文件。
const appConfig = require('./config/appConfig');

App({
  onLaunch() {
    this.globalData = {
      env: appConfig.cloudEnvId
    };

    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上基础库以使用云开发能力');
      return;
    }

    const cloudOptions = {
      traceUser: true
    };

    // cloudEnvId 为空时交给微信开发者工具使用默认云环境；正式运行建议显式填写。
    if (this.globalData.env) {
      cloudOptions.env = this.globalData.env;
    }

    wx.cloud.init(cloudOptions);
  }
});
