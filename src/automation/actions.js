const { getOrCreateContext, isLoggedIn } = require('./browser')

/**
 * 执行 fill 动作：检测登录状态 → 按需登录 → 填写表单
 *
 * @param {object} parsedAction - urlParser.parseProtocolUrl 的返回值
 * @param {string} userDataDir  - Electron app.getPath('userData')
 * @param {(level: string, msg: string) => void} onLog - 日志回调
 */
async function executeFillAction(parsedAction, userDataDir, onLog) {
  const { targetUrl, credentials, fields } = parsedAction

  if (!targetUrl) {
    onLog('error', '缺少必要参数: url（目标页面地址）')
    return
  }

  // ── 启动浏览器上下文 ───────────────────────────────────────────────────────
  onLog('info', '正在启动浏览器上下文...')
  let page
  try {
    const result = await getOrCreateContext(userDataDir)
    page = result.page
  } catch (err) {
    onLog('error', `浏览器启动失败: ${err.message}`)
    return
  }
  onLog('success', '浏览器上下文就绪')

  // ── 登录检测 ───────────────────────────────────────────────────────────────
  onLog('info', '检测登录状态...')
  const loggedIn = await isLoggedIn(page, targetUrl)

  if (!loggedIn) {
    onLog('warn', '未登录，开始执行登录流程')

    if (!credentials.username || !credentials.password) {
      onLog('error', '需要登录但未提供凭据（请在 URL 中传入 username 和 password）')
      return
    }

    // 推导 login 页面 URL（将 dashboard.html 替换为 login.html）
    const loginUrl = targetUrl.replace('dashboard.html', 'login.html')

    try {
      await page.goto(loginUrl, { waitUntil: 'domcontentloaded' })
      await page.fill('#username', credentials.username)
      await page.fill('#password', credentials.password)
      await page.click('#loginBtn')

      // 等待跳转到 dashboard
      await page.waitForURL(/dashboard\.html/, { timeout: 8000 })
      onLog('success', `登录成功（用户: ${credentials.username}）`)
    } catch (err) {
      onLog('error', `登录失败: ${err.message}`)
      return
    }
  } else {
    onLog('info', '已检测到登录状态，跳过登录直接填写表单')
  }

  // ── 确保在目标页面 ────────────────────────────────────────────────────────
  try {
    if (!page.url().includes('dashboard')) {
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded' })
    }
  } catch (err) {
    onLog('error', `导航到目标页面失败: ${err.message}`)
    return
  }

  // ── 填写表单 ───────────────────────────────────────────────────────────────
  onLog('info', '开始填写表单字段...')

  try {
    if (fields.fullName) {
      await page.fill('#fullName', fields.fullName)
      onLog('info', `姓名 → ${fields.fullName}`)
    }

    if (fields.email) {
      await page.fill('#email', fields.email)
      onLog('info', `邮箱 → ${fields.email}`)
    }

    if (fields.age) {
      await page.fill('#age', fields.age)
      onLog('info', `年龄 → ${fields.age}`)
    }

    if (fields.city) {
      await page.selectOption('#city', fields.city)
      onLog('info', `城市 → ${fields.city}`)
    }

    if (fields.gender) {
      await page.check(`input[name="gender"][value="${fields.gender}"]`)
      onLog('info', `性别 → ${fields.gender}`)
    }

    if (fields.hobbies) {
      const hobbyList = fields.hobbies.split(',').map(h => h.trim()).filter(Boolean)
      for (const hobby of hobbyList) {
        await page.check(`input[name="hobby"][value="${hobby}"]`)
      }
      onLog('info', `爱好 → ${hobbyList.join(', ')}`)
    }

    if (fields.bio) {
      await page.fill('#bio', fields.bio)
      onLog('info', `简介 → ${fields.bio.substring(0, 20)}${fields.bio.length > 20 ? '...' : ''}`)
    }

    onLog('success', '表单填写完毕！浏览器窗口保持打开，请检查填写结果。')

  } catch (err) {
    onLog('error', `填写表单时出错: ${err.message}`)
  }
}

module.exports = { executeFillAction }
