const logPanel = document.getElementById('log-panel')
const statusDot = document.getElementById('status-dot')
const statusText = document.getElementById('status-text')
const appVersionEl = document.getElementById('app-version')

const LEVEL_ICON = {
  info: 'ℹ',
  success: '✓',
  warn: '⚠',
  error: '✕',
}

// 加载应用版本号
window.electronAPI.getAppVersion().then(v => {
  appVersionEl.textContent = `v${v}`
})

// 接收主进程推送的日志条目
window.electronAPI.onLogEntry((entry) => {
  appendLog(entry)
  updateStatus(entry.level)
})

function appendLog(entry) {
  const item = document.createElement('div')
  item.className = `log-item log-${entry.level}`
  item.innerHTML =
    `<span class="log-time">${entry.time}</span>` +
    `<span class="log-icon">${LEVEL_ICON[entry.level] || '·'}</span>` +
    `<span class="log-msg">${escapeHtml(entry.message)}</span>`
  logPanel.appendChild(item)
  logPanel.scrollTop = logPanel.scrollHeight
}

function updateStatus(level) {
  statusDot.className = 'dot'
  if (level === 'error') {
    statusDot.classList.add('error')
    statusText.textContent = '出现错误'
  } else if (level === 'success') {
    statusDot.classList.add('success')
    statusText.textContent = '执行完成'
  } else if (level === 'warn') {
    statusDot.classList.add('warn')
    statusText.textContent = '正在处理'
  } else {
    statusDot.classList.add('running')
    statusText.textContent = '正在执行'
  }
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// 清空日志
document.getElementById('clear-btn').addEventListener('click', () => {
  logPanel.innerHTML = ''
  statusDot.className = 'dot idle'
  statusText.textContent = '等待指令'
})

// 关闭窗口
document.getElementById('close-btn').addEventListener('click', () => {
  window.electronAPI.closeWindow()
})

// 触发测试（开发调试用）
document.getElementById('test-btn').addEventListener('click', () => {
  statusDot.className = 'dot running'
  statusText.textContent = '正在执行测试...'
  window.electronAPI.triggerFillTest()
})
