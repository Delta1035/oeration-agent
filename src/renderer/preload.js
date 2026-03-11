const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  // 监听主进程推送的日志条目
  onLogEntry: (callback) => {
    ipcRenderer.on('log-entry', (event, entry) => callback(entry))
  },

  // 隐藏窗口
  closeWindow: () => ipcRenderer.invoke('close-window'),

  // 获取应用版本
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),

  // 触发测试填写（开发调试用）
  triggerFillTest: () => ipcRenderer.invoke('trigger-fill-test'),
})
