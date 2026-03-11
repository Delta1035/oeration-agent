const { app, ipcMain, Menu } = require('electron')
const path = require('path')
const windowManager = require('./windowManager')

const PROTOCOL = 'operation-agent'

// 移除默认菜单栏（File / Edit / View / Window / Help）
Menu.setApplicationMenu(null)

// ── 单实例锁 ────────────────────────────────────────────────────────────────
const gotLock = app.requestSingleInstanceLock()

if (!gotLock) {
  // 这是第二个实例，直接退出（主实例会收到 second-instance 事件）
  app.quit()
  process.exit(0)
}

// Windows/Linux：第二实例尝试启动时，主实例收到此事件，协议 URL 在 commandLine 末尾
app.on('second-instance', (event, commandLine) => {
  const url = commandLine.find(arg => arg.startsWith(`${PROTOCOL}://`))
  if (url) {
    handleProtocolUrl(url)
  }
  windowManager.showWindow()
})

// ── 注册自定义协议 ──────────────────────────────────────────────────────────
// 开发环境需要传入 electron 可执行路径和入口文件路径
if (process.defaultApp) {
  // 开发模式：electron . 方式启动
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [
      path.resolve(process.argv[1])
    ])
  }
} else {
  // 打包后
  app.setAsDefaultProtocolClient(PROTOCOL)
}

// ── 应用就绪 ────────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  windowManager.createLogWindow()
  registerIpcHandlers()

  // macOS：通过 open-url 事件接收协议 URL
  app.on('open-url', (event, url) => {
    event.preventDefault()
    handleProtocolUrl(url)
  })

  // 处理启动时携带的协议 URL（Windows：作为命令行参数传入）
  const launchUrl = process.argv.find(arg => arg.startsWith(`${PROTOCOL}://`))
  if (launchUrl) {
    // 稍微延迟，等窗口创建完毕
    setTimeout(() => handleProtocolUrl(launchUrl), 500)
  } else {
    // 无协议参数时直接显示窗口（方便开发调试）
    windowManager.showWindow()
    windowManager.sendLog('info', `Operation Agent 已启动，等待 ${PROTOCOL}:// 协议调用`)
    windowManager.sendLog('info', `测试协议：在浏览器地址栏输入 ${PROTOCOL}://ping`)
  }
})

// ── 退出前清理 ───────────────────────────────────────────────────────────────
app.on('before-quit', async () => {
  try {
    const { closeContext } = require('../automation/browser')
    await closeContext()
  } catch (e) {
    // ignore
  }
})

// macOS 不退出
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // 保持运行，不退出（等待下次协议调用）
  }
})

// ── 核心调度函数 ──────────────────────────────────────────────────────────────
async function handleProtocolUrl(rawUrl) {
  const { parseProtocolUrl } = require('../automation/urlParser')
  const { executeFillAction } = require('../automation/actions')

  windowManager.sendLog('info', `收到协议 URL: ${rawUrl}`)

  let parsedAction
  try {
    parsedAction = parseProtocolUrl(rawUrl)
  } catch (e) {
    windowManager.sendLog('error', `URL 解析失败: ${e.message}`)
    return
  }

  windowManager.showWindow()
  windowManager.sendLog('info', `动作: ${parsedAction.action}`)

  if (parsedAction.action === 'ping') {
    windowManager.sendLog('success', 'pong! Operation Agent 运行正常')
    return
  }

  if (parsedAction.action === 'fill') {
    await executeFillAction(
      parsedAction,
      app.getPath('userData'),
      (level, msg) => windowManager.sendLog(level, msg)
    )
    return
  }

  windowManager.sendLog('warn', `未知动作: ${parsedAction.action}`)
}

// ── IPC 处理器 ────────────────────────────────────────────────────────────────
function registerIpcHandlers() {
  ipcMain.handle('close-window', () => {
    windowManager.hideWindow()
  })

  ipcMain.handle('get-app-version', () => {
    return app.getVersion()
  })

  // 手动触发测试（渲染进程调试用）
  ipcMain.handle('trigger-fill-test', async () => {
    const dashboardPath = path.resolve(
      __dirname,
      '../../..', 'playwrite-demo', 'test-pages', 'dashboard.html'
    )
    const testUrl = `operation-agent://fill` +
      `?url=${encodeURIComponent('file:///' + dashboardPath.replace(/\\/g, '/'))}` +
      `&username=admin&password=123456` +
      `&fullName=${encodeURIComponent('张三')}` +
      `&email=${encodeURIComponent('zhangsan@example.com')}` +
      `&age=28&city=shanghai&gender=male` +
      `&hobbies=${encodeURIComponent('coding,reading')}` +
      `&bio=${encodeURIComponent('测试简介')}`
    await handleProtocolUrl(testUrl)
  })
}
