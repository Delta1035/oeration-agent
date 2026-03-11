const { URL } = require('url')

/**
 * 解析 operation-agent:// 协议 URL
 *
 * 格式示例：
 *   operation-agent://ping
 *   operation-agent://fill?url=<encodedUrl>&username=admin&password=123456&fullName=...
 *
 * @param {string} rawUrl
 * @returns {{
 *   action: string,
 *   targetUrl: string|null,
 *   credentials: { username: string|null, password: string|null },
 *   fields: Record<string, string|null>
 * }}
 */
function parseProtocolUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('无效的 URL')
  }

  // Node.js URL 类无法解析自定义协议，将 operation-agent:// 替换为 http:// 再解析
  const normalized = rawUrl.replace(/^operation-agent:\/\//i, 'http://operation-agent-host/')
  let parsed
  try {
    parsed = new URL(normalized)
  } catch (e) {
    throw new Error(`URL 格式错误: ${e.message}`)
  }

  // action 是路径的第一段（去掉开头的 /）
  const action = parsed.pathname.replace(/^\//, '') || parsed.hostname

  const get = (key) => {
    const val = parsed.searchParams.get(key)
    if (val === null) return null
    try {
      return decodeURIComponent(val)
    } catch {
      return val
    }
  }

  return {
    action,
    targetUrl: get('url'),
    credentials: {
      username: get('username'),
      password: get('password'),
    },
    fields: {
      fullName: get('fullName'),
      email: get('email'),
      age: get('age'),
      city: get('city'),
      gender: get('gender'),
      hobbies: get('hobbies'),   // 逗号分隔，如 "coding,reading"
      bio: get('bio'),
    }
  }
}

module.exports = { parseProtocolUrl }
