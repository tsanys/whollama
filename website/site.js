(() => {
  const ICON = {
    copy: '<svg class="icon icon-copy" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><rect x="5.25" y="5.25" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.75 5.25V2.75H2.75v8H5.25" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    check: '<svg class="icon icon-check" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M3.25 8.25 6.5 11.5 12.75 4.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    fail: '<svg class="icon icon-fail" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4.25 4.25 11.75 11.75M11.75 4.25 4.25 11.75" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  }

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
      if (!code || pre.closest('.specimen') || pre.parentElement?.classList.contains('code-block')) continue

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
      button.innerHTML = ICON.copy + ICON.check + ICON.fail
      button.setAttribute('aria-label', 'Copy code')

      let resetTimer
      button.addEventListener('click', async () => {
        window.clearTimeout(resetTimer)
        const copied = await writeClipboard(code.textContent.trim())
        button.dataset.state = copied ? 'copied' : 'failed'
        button.setAttribute('aria-label', copied ? 'Code copied' : 'Copy failed')
        status.textContent = copied ? 'Code copied to clipboard' : 'Unable to copy code'
        resetTimer = window.setTimeout(() => {
          button.dataset.state = ''
          button.setAttribute('aria-label', 'Copy code')
          status.textContent = ''
        }, 1600)
      })

      wrapper.append(button, status)
    }
  }

  function enhanceFaq() {
    for (const button of document.querySelectorAll('.faq-item button')) {
      const panel = document.getElementById(button.getAttribute('aria-controls'))
      if (!panel) continue
      button.addEventListener('click', () => {
        const open = button.getAttribute('aria-expanded') === 'true'
        button.setAttribute('aria-expanded', open ? 'false' : 'true')
        if (open) {
          panel.classList.remove('is-open')
          panel.addEventListener('transitionend', () => {
            if (button.getAttribute('aria-expanded') !== 'true') panel.hidden = true
          }, { once: true })
        } else {
          panel.hidden = false
          requestAnimationFrame(() => panel.classList.add('is-open'))
        }
      })
    }
  }

  function enhanceReveal() {
    const nodes = document.querySelectorAll('[data-reveal]')
    if (!nodes.length) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-in'))
      return
    }
    document.documentElement.classList.add('motion')
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-in')
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.16, rootMargin: '0px 0px -6% 0px' })
    nodes.forEach((node) => observer.observe(node))
  }

  function startField() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = document.createElement('canvas')
    canvas.className = 'field'
    canvas.setAttribute('aria-hidden', 'true')
    document.body.prepend(canvas)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pointer = { x: -9999, y: -9999 }
    const dots = []
    let width = 0
    let height = 0
    let running = true

    function seed() {
      const count = Math.min(110, Math.max(48, Math.floor(width / 16)))
      dots.length = 0
      for (let i = 0; i < count; i += 1) {
        dots.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.18,
          vy: (Math.random() - 0.5) * 0.18,
        })
      }
    }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * ratio)
      canvas.height = Math.floor(height * ratio)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      seed()
    }

    function frame() {
      if (!running) return
      ctx.clearRect(0, 0, width, height)
      for (const dot of dots) {
        const dx = dot.x - pointer.x
        const dy = dot.y - pointer.y
        const dist = Math.hypot(dx, dy)
        if (dist < 150 && dist > 0) {
          const force = (150 - dist) / 150
          dot.vx += (dx / dist) * force * 0.12
          dot.vy += (dy / dist) * force * 0.12
        }
        dot.vx *= 0.985
        dot.vy *= 0.985
        dot.x += dot.vx
        dot.y += dot.vy
        if (dot.x < 0) dot.x = width
        if (dot.x > width) dot.x = 0
        if (dot.y < 0) dot.y = height
        if (dot.y > height) dot.y = 0
        const close = dist < 170
        ctx.fillStyle = close ? 'rgba(40, 79, 59, 0.55)' : 'rgba(40, 79, 59, 0.2)'
        ctx.beginPath()
        ctx.arc(dot.x, dot.y, close ? 2.1 : 1.25, 0, Math.PI * 2)
        ctx.fill()
      }
      window.requestAnimationFrame(frame)
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', (event) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
    })
    window.addEventListener('pointerleave', () => {
      pointer.x = -9999
      pointer.y = -9999
    })
    document.addEventListener('visibilitychange', () => {
      running = !document.hidden
      if (running) frame()
    })
    frame()
  }

  function start() {
    enhanceCodeBlocks()
    enhanceFaq()
    enhanceReveal()
    startField()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true })
  } else {
    start()
  }
})()
