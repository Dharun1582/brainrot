/**
 * Share/copy a text message with the current page link.
 * No images — message only. Works in Chrome, Firefox, Safari.
 */

/**
 * @param {{ title: string, text: string }} options
 *   - title: share title (e.g. game name)
 *   - text: full message (game name, username, score, tag, etc.)
 * @returns {{ success: boolean, message: string }}
 */
export async function shareWithLink({ title, text }) {
  const shareUrl = typeof window !== 'undefined' ? window.location.href : ''
  const fullText = shareUrl ? `${text}\n${shareUrl}` : text

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title,
        text: fullText,
        url: shareUrl,
      })
      return { success: true, message: 'Shared!' }
    } catch (e) {
      if (e?.name === 'AbortError') return { success: false, message: '' }
    }
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(fullText)
      return { success: true, message: 'Copied! Paste to share.' }
    }
    const ta = document.createElement('textarea')
    ta.value = fullText
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
      return { success: true, message: 'Copied! Paste to share.' }
    } finally {
      document.body.removeChild(ta)
    }
  } catch (e) {
    return { success: false, message: 'Copy not supported — try a different browser.' }
  }
}
