const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

let _context = null
let _page = null

/**
 * 获取或创建 Playwright persistentContext
 * 只要 Electron 进程不退出，context 和 page 就保持活跃，
 * 多次 web 调用可复用同一 context（保持登录状态）。
 *
 * @param {string} userDataDir - Electron app.getPath('userData')
 * @returns {Promise<{ context: import('playwright').BrowserContext, page: import('playwright').Page }>}
 */
async function getOrCreateContext(userDataDir) {
  // 如果已有活跃的 context 和 page，直接复用
  if (_context && _page && !_page.isClosed()) {
    return { context: _context, page: _page }
  }

  const profileDir = path.join(userDataDir, 'playwright-profile')
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true })
  }

  const executablePath = findChromePath()

  _context = await chromium.launchPersistentContext(profileDir, {
    headless: false,   // 设为 true 可后台无头运行；false 可看到自动化过程
    executablePath,    // undefined 时 Playwright 使用自己安装的 chromium
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      // 允许 file:// 协议页面访问本地文件（演示用）
      '--allow-file-access-from-files',
      '--disable-web-security',
    ]
  })

  // 使用已有页面或新建一个
  const pages = _context.pages()
  _page = pages.length > 0 ? pages[0] : await _context.newPage()

  return { context: _context, page: _page }
}

/**
 * 检测当前 page 是否处于已登录状态
 * 策略：导航到 dashboard URL，若未被重定向到 login 则视为已登录
 *
 * @param {import('playwright').Page} page
 * @param {string} dashboardUrl
 * @returns {Promise<boolean>}
 */
async function isLoggedIn(page, dashboardUrl) {
  try {
    await page.goto(dashboardUrl, { waitUntil: 'domcontentloaded', timeout: 8000 })
    // 等待页面稳定
    await page.waitForTimeout(300)

    const currentUrl = page.url()

    // 如果跳转到 login 页，则未登录
    if (currentUrl.includes('login')) return false

    // 如果仍在 dashboard，检查 sessionStorage
    if (currentUrl.includes('dashboard')) {
      const loggedIn = await page.evaluate(() => sessionStorage.getItem('loggedIn'))
      return loggedIn === 'true'
    }

    return false
  } catch {
    return false
  }
}

/**
 * 关闭 context（Electron 退出前调用）
 */
async function closeContext() {
  if (_context) {
    try {
      await _context.close()
    } catch {
      // ignore
    }
    _context = null
    _page = null
  }
}

/**
 * 查找系统已安装的 Chrome 路径（Windows）
 * 找不到时返回 undefined，Playwright 会使用自己安装的 chromium
 */
function findChromePath() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe')
      : null,
  ].filter(Boolean)

  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }

  return undefined  // 回退到 Playwright 安装的 chromium
}

module.exports = { getOrCreateContext, isLoggedIn, closeContext }
