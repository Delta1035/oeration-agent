const { BrowserWindow } = require('electron')
const path = require('path')

let _win = null

function createLogWindow() {
  _win = new BrowserWindow({
    width: 520,
    height: 420,
    minWidth: 400,
    minHeight: 300,
    alwaysOnTop: false,
    resizable: true,
    show: false,
    title: 'Operation Agent',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../renderer/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  })

  _win.loadFile(path.join(__dirname, '../renderer/index.html'))

  // 关闭按钮只隐藏，不销毁窗口（保持 Playwright context 活跃）
  _win.on('close', (e) => {
    e.preventDefault()
    _win.hide()
  })
}

function showWindow() {
  if (!_win || _win.isDestroyed()) {
    createLogWindow()
  }
  _win.show()
  _win.focus()
}

function hideWindow() {
  if (_win && !_win.isDestroyed()) {
    _win.hide()
  }
}

function sendLog(level, message) {
  if (_win && !_win.isDestroyed()) {
    _win.webContents.send('log-entry', {
      level,
      message,
      time: new Date().toLocaleTimeString('zh-CN', { hour12: false })
    })
  }
}

module.exports = { createLogWindow, showWindow, hideWindow, sendLog }
