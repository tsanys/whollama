(() => {
  const COPY_LABEL = 'Copy'
  const COPIED_LABEL = 'Copied'
  const FAILED_LABEL = 'Copy failed'

  async function writeClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text)
        return true
      } catch {
        // Fall through to the legacy path below.
      }
    }

    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '-9999px'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()

    let copied
    try {
      copied = document.execCommand('copy')
    } catch {
      copied = false
    }
    textarea.remove()
    return copied
  }

  function enhanceCodeBlocks() {
    for (const pre of document.querySelectorAll('pre')) {
      const code = pre.querySelector('code')
      if (!code || pre.parentElement?.classList.contains('code-block')) continue

      const wrapper = document.createElement('div')
      wrapper.className = 'code-block'
      pre.replaceWith(wrapper)
      wrapper.appendChild(pre)

      const status = document.createElement('span')
      status.className = 'visually-hidden'
      status.setAttribute('role', 'status')
      status.setAttribute('aria-live', 'polite')

      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'copy-button'
      button.textContent = COPY_LABEL
      button.setAttribute('aria-label', 'Copy code')

      let resetTimer
      button.addEventListener('click', async () => {
        window.clearTimeout(resetTimer)
        const copied = await writeClipboard(code.textContent.trim())
        button.textContent = copied ? COPIED_LABEL : FAILED_LABEL
        button.dataset.state = copied ? 'copied' : 'failed'
        button.setAttribute('aria-label', copied ? 'Code copied' : 'Copy failed')
        status.textContent = copied ? 'Code copied to clipboard' : 'Unable to copy code'
        resetTimer = window.setTimeout(() => {
          button.textContent = COPY_LABEL
          button.dataset.state = ''
          button.setAttribute('aria-label', 'Copy code')
          status.textContent = ''
        }, 1800)
      })

      wrapper.append(button, status)
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enhanceCodeBlocks, { once: true })
  } else {
    enhanceCodeBlocks()
  }
})()
