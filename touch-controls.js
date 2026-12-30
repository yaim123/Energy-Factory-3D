(() => {
  'use strict'
  const root = document.getElementById('touch-controls')
  const enabled = navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches
  const byId = id => document.getElementById(id)
  const coop = byId('coop'), modal = byId('coop-modal'), message = byId('coop-message')
  const settings = byId('pad-settings'), options = byId('pad-options'), fullscreen = byId('fs-btn')
  const ping = byId('ping-btn'), menu = byId('ping-menu'), banner = byId('ping-banner')
  const labels = Array.from(menu.children, el => el.textContent)
  let inviting = false
  let mode = -1, count = -1, seat = -1, command = 0, bannerTimer, cooldown
  const subscriptions = new AbortController()
  const on = (el, type, fn) => el.addEventListener(type, fn, {signal: subscriptions.signal})
  function panel(button, popup, open) {
    popup.hidden = !open
    button.setAttribute('aria-expanded', String(open))
  }
  function fullscreenLabel() {
    fullscreen.textContent = document.fullscreenElement ? (inviting ? '친구 초대 · 화면 축소 ⛶' : '화면 축소 ⛶') :
      enabled && mode === 0 ? '전체화면으로 플레이 ⛶' : '전체화면 ⛶'
  }
  on(document, 'fullscreenchange', fullscreenLabel)
  on(settings, 'click', () => panel(settings, options, options.hidden))
  on(byId('pad-close'), 'click', () => panel(settings, options, false))
  on(options, 'click', ({target}) => {
    const {size, fps} = target.dataset
    if (!size && !fps) return
    for (const button of target.parentElement.children)
      button.setAttribute('aria-pressed', String(button === target))
    if (size) root.style.setProperty('--stick-size', size)
    if (fps) command = Number(fps)
  })
  on(ping, 'click', () => panel(ping, menu, menu.hidden))
  on(menu, 'click', ({target}) => {
    const index = Array.from(menu.children).indexOf(target)
    if (index < 0) return
    command = index + 1
    panel(ping, menu, false)
  })
  on(byId('stay'), 'click', () => { command = 8 })
  on(byId('leave'), 'click', () => { command = 7 })
  function clearSignal() {
    clearTimeout(bannerTimer)
    clearTimeout(cooldown)
    banner.hidden = true
    ping.disabled = false
  }
  on(window, 'pagehide', () => { clearSignal(); subscriptions.abort(); window.efTouch?.dispose() })
  window.efCoop = {
    inviting(value) {
      inviting = value
      fullscreenLabel()
    },
    render(next, seconds, player) {
      if (next !== mode || seconds !== count || player !== seat) {
        mode = next
        count = seconds
        seat = player
        coop.hidden = false
        settings.hidden = !(enabled && mode === 0)
        ping.hidden = mode !== 2
        if (mode !== 0) panel(settings, options, false)
        if (mode !== 2) {
          panel(ping, menu, false)
          clearSignal()
        }
        modal.hidden = mode !== 1 && mode !== 3 && mode !== 6
        byId('confirm-actions').hidden = mode !== 6
        modal.dataset.mode = mode
        message.textContent = mode === 6 ? '두 사람의 게임이 끝나요. 나갈까요?' :
          mode === 3 ? '연결 복구 중… 최대 20초간 기다려 주세요' :
          mode === 1 ? (seat ? '스파크' : '볼트') + '  ·  ' + (count || '준비 중') : ''
        fullscreenLabel()
      }
      const value = command
      command = 0
      return value
    },
    signal(code, mine) {
      banner.textContent = (mine ? '나' : seat ? '볼트' : '스파크') + '  ·  ' + labels[code - 1]
      banner.hidden = false
      clearTimeout(bannerTimer)
      bannerTimer = setTimeout(() => { banner.hidden = true }, 2200)
      if (mine) {
        ping.disabled = true
        clearTimeout(cooldown)
        cooldown = setTimeout(() => { ping.disabled = false }, 1550)
      }
    }
  }
  if (!enabled) return

  const stick = document.getElementById('move-stick')
  const base = stick.querySelector('.stick-base')
  const thumb = stick.querySelector('.thumb')
  const work = document.getElementById('work')
  const dash = document.getElementById('dash')
  const fever = document.getElementById('fever')
  const seatName = document.getElementById('my-seat')
  const partnerFever = document.getElementById('partner-fever')
  const hintLabel = document.getElementById('action-hint')
  const events = new AbortController()
  const listen = (node, type, handler) => node.addEventListener(type, handler, { signal: events.signal })

  // Match FactoryTouchControls.Merge. Signed 8-bit axes followed by hold and press bits.
  const HOLD = 1 << 16, WORK = 1 << 17, DASH = 1 << 18, FEVER = 1 << 19
  const buttons = new Map([[stick, 0], [work, WORK], [dash, DASH], [fever, FEVER]])
  const fingers = new Map()
  let axes = 0, presses = 0
  let centerX = 0, centerY = 0, radius = 0

  function startStick(event) {
    const bounds = stick.getBoundingClientRect()
    const x = bounds.left + bounds.width / 2
    const y = bounds.top + bounds.height / 2
    radius = bounds.width * .255
    // A small movable origin forgives off-centre starts without moving the pad over the factory.
    const offsetX = event.clientX - x, offsetY = event.clientY - y
    const shift = Math.min(1, bounds.width * .115 / Math.max(1, Math.hypot(offsetX, offsetY)))
    centerX = x + offsetX * shift
    centerY = y + offsetY * shift
    base.style.transform = 'translate(' + offsetX * shift + 'px,' + offsetY * shift + 'px)'
    move(event)
  }

  function move(event) {
    if (fingers.get(stick) !== event.pointerId) return
    let x = event.clientX - centerX, y = event.clientY - centerY
    const distance = Math.hypot(x, y)
    const ratio = Math.min(1, radius / Math.max(1, distance))
    thumb.style.transform = 'translate(' + x * ratio + 'px,' + y * ratio + 'px)'
    // Ignore thumb jitter and slightly straighten near-horizontal/vertical travel.
    if (distance < radius * .15) { axes = 0; return }
    if (Math.abs(x) < Math.abs(y) * .15) x = 0
    if (Math.abs(y) < Math.abs(x) * .15) y = 0
    const speed = Math.min(1, (distance / radius - .15) / .72)
    const scale = 127 * speed / Math.hypot(x, y)
    axes = (Math.round(x * scale) & 255) | ((Math.round(-y * scale) & 255) << 8)
  }

  function press(event) {
    const target = event.currentTarget
    if (root.hidden || event.button !== 0 || fingers.has(target) || target.getAttribute('aria-disabled') === 'true') return
    event.preventDefault()
    target.setPointerCapture(event.pointerId)
    fingers.set(target, event.pointerId)
    target.classList.add('held')
    if (target === stick) startStick(event)
    else presses |= buttons.get(target)
  }

  function release(target, cancelled) {
    const id = fingers.get(target)
    if (id === undefined) return
    fingers.delete(target)
    if (target.hasPointerCapture(id)) target.releasePointerCapture(id)
    target.classList.remove('held')
    if (cancelled) presses &= ~buttons.get(target)
    if (target === stick) {
      axes = 0
      base.style.transform = thumb.style.transform = ''
    }
  }

  function end(event) {
    if (fingers.get(event.currentTarget) === event.pointerId)
      release(event.currentTarget, event.type !== 'pointerup')
  }

  function reset() {
    for (const node of buttons.keys()) release(node, true)
    axes = presses = 0
  }

  function hide() {
    reset()
    root.hidden = true
  }

  function dispose() {
    hide()
    events.abort()
  }

  for (const node of buttons.keys()) {
    listen(node, 'pointerdown', press)
    listen(node, 'pointerup', end)
    listen(node, 'pointercancel', end)
    listen(node, 'lostpointercapture', end)
    listen(node, 'contextmenu', event => event.preventDefault())
  }
  listen(stick, 'pointermove', move)
  listen(window, 'blur', reset)
  listen(window, 'resize', reset)
  listen(window, 'pagehide', reset)
  listen(document, 'visibilitychange', reset)
  listen(document, 'fullscreenchange', reset)

  function read() {
    const state = axes | presses | (fingers.has(work) ? HOLD : 0)
    presses = 0
    return state
  }

  function text(node, value) {
    if (node.textContent !== value) node.textContent = value
  }

  function updateKey(node, label, percent, disabled) {
    text(node.querySelector('span'), label)
    node.style.setProperty('--progress', percent + '%')
    node.setAttribute('aria-disabled', String(disabled))
  }

  function actionName(hint) {
    if (!hint || hint.endsWith(')') && !hint.includes('분사')) return '작업'
    if (hint.includes('꾹 조립')) return '꾹 조립'
    if (hint.includes('분사')) return '꾹 소화'
    if (hint.includes('출고하기')) return '출고'
    if (hint.includes('충전하기')) return '충전'
    return hint.match(/꺼내기|집기|줍기|놓기|넣기|반납|교환|올리기|회수|버리기/)?.[0] || '작업'
  }

  function render(seat, dashTenths, owner, seconds, charge, partner, progress, hint) {
    root.dataset.seat = seat
    text(seatName, seat === 0 ? 'P1 볼트' : 'P2 스파크')
    text(partnerFever, '친구 피버 ' + (owner === 1 - seat ? seconds + '초' : partner >= 100 ? '준비' : partner + '%'))
    text(hintLabel, hint || '집기·놓기는 한 번, 조립·소화는 꾹')
    work.classList.toggle('busy', progress !== 0)
    updateKey(work, progress < 0 ? '소화 중' : progress > 0 ? '조립 중' : actionName(hint), Math.abs(progress) || 100, false)
    updateKey(dash, dashTenths > 0 ? (dashTenths / 10).toFixed(1) + '초' : '대시',
      Math.max(0, 100 * (1 - dashTenths / 14)), dashTenths > 0)
    const active = owner === seat
    fever.classList.toggle('active', active)
    const label = active ? seconds + '초' : owner >= 0 ? '잠금' : charge >= 100 ? '피버' : charge + '%'
    updateKey(fever, label, active ? seconds * 10 : charge, owner >= 0 || charge < 100)
    root.hidden = false
  }

  window.efTouch = { enabled, read, render, hide, dispose }
})()
