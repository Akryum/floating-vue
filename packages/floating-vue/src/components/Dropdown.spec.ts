import { expect, it, vi } from 'vitest'
import { createApp, createVNode, h } from 'vue'
import { Dropdown } from './Dropdown'
import { Menu } from './Menu'

it.each(['button', 'svg'])('closes once and restores the %s opener when focus moves during the show delay', async (tag) => {
  const host = document.body.appendChild(document.createElement('div'))
  const onHide = vi.fn()
  const app = createApp(() => h(Dropdown, {
    popperTriggers: ['focus'],
    positioningDisabled: true,
    handleResize: false,
    onHide,
  }, {
    default: () => [h(tag, { tabindex: 0, id: 'opener' }), h('button', 'Second')],
  }))
  try {
    app.mount(host)
    const opener = host.querySelector<HTMLElement | SVGElement>('#opener')!
    const other = host.querySelector<HTMLButtonElement>('button:last-of-type')!
    opener.focus()
    opener.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    other.focus()
    await vi.waitFor(() => expect(document.activeElement?.classList.contains('v-popper__popper--shown')).toBe(true))
    document.activeElement!.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(document.querySelector('.v-popper__popper--shown')).toBeNull())
    expect(document.activeElement).toBe(opener)
    expect(onHide).toHaveBeenCalledTimes(1)
  } finally {
    app.unmount()
    host.remove()
  }
})

it('restores the clicked control inside a shared trigger wrapper', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  const app = createApp(() => h(Dropdown, { positioningDisabled: true, handleResize: false }, {
    default: () => h('div', [h('button', 'First'), h('button', h('span', 'Second'))]),
  }))
  try {
    app.mount(host)
    const [first, second] = host.querySelectorAll('button')
    first.focus()
    second.querySelector('span')!.click()
    await vi.waitFor(() => expect(document.activeElement?.classList.contains('v-popper__popper--shown')).toBe(true))
    document.activeElement!.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(document.querySelector('.v-popper__popper--shown')).toBeNull())
    expect(document.activeElement).toBe(second)
  } finally {
    app.unmount()
    host.remove()
  }
})

it('keeps focus on the opener when Escape closes the dropdown during its opening transition', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  const onHide = vi.fn()
  const app = createApp(() => h(Dropdown, {
    positioningDisabled: true,
    handleResize: false,
    onHide,
    onApplyShow: () => {
      const item = document.querySelector<HTMLButtonElement>('.v-popper__inner button')!
      item.focus()
      item.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
    },
  }, {
    default: () => h('button', 'Open'),
    popper: () => h('button', 'Item'),
  }))
  try {
    app.mount(host)
    const opener = host.querySelector('button')!
    opener.focus()
    opener.click()
    await vi.waitFor(() => expect(onHide).toHaveBeenCalledOnce())
    await vi.waitFor(() => expect(document.querySelector('.v-popper__popper--hide-to .v-popper__inner button')).toBeTruthy())
    expect(document.activeElement).toBe(opener)
  } finally {
    app.unmount()
    host.remove()
  }
})

it('keeps the opener when hovering the menu cancels a delayed hide', async () => {
  const host = document.body.appendChild(document.createElement('div'))
  const app = createApp(() => createVNode(Menu, { delay: { show: 1, hide: 100 }, positioningDisabled: true, handleResize: false }, {
    default: () => h('button', 'Open menu'),
  }))
  try {
    app.mount(host)
    const opener = host.querySelector('button')!
    opener.focus()
    await vi.waitFor(() => expect(document.activeElement?.classList.contains('v-popper__popper--shown')).toBe(true))
    const menu = document.activeElement!
    menu.dispatchEvent(new MouseEvent('mouseenter'))
    menu.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(document.querySelector('.v-popper__popper--shown')).toBeNull())
    expect(document.activeElement).toBe(opener)
  } finally {
    app.unmount()
    host.remove()
  }
})

it('restores focus on Escape while a menu is closing after pointer leave', async () => {
  vi.useFakeTimers()
  const host = document.body.appendChild(document.createElement('div'))
  const onHide = vi.fn()
  const app = createApp(() => createVNode(Menu, {
    delay: { show: 0, hide: 500 },
    positioningDisabled: true,
    handleResize: false,
    onHide,
  }, {
    default: () => h('button', 'Open menu'),
    popper: () => h('button', 'Item'),
  }))
  try {
    app.mount(host)
    const opener = host.querySelector('button')!
    opener.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.advanceTimersByTimeAsync(150)
    const menu = document.querySelector('.v-popper__popper--shown')!
    const item = menu.querySelector('button')!
    item.focus()
    menu.dispatchEvent(new MouseEvent('mouseleave'))
    await vi.advanceTimersByTimeAsync(200)
    expect(onHide).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(item)

    item.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
    expect(document.activeElement).toBe(opener)

    await vi.advanceTimersByTimeAsync(300)
    expect(menu.classList.contains('v-popper__popper--shown')).toBe(false)
    expect(onHide).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(opener)
  } finally {
    app.unmount()
    host.remove()
    vi.useRealTimers()
  }
})

it('finishes the opening transition when the pointer cancels a delayed hide', async () => {
  vi.useFakeTimers()
  const host = document.body.appendChild(document.createElement('div'))
  const app = createApp(() => createVNode(Menu, {
    delay: { show: 0, hide: 500 },
    positioningDisabled: true,
    handleResize: false,
    onApplyShow: () => host.querySelector('button')!.dispatchEvent(new MouseEvent('mouseleave')),
  }, {
    default: () => h('button', 'Open menu'),
  }))
  try {
    app.mount(host)
    host.querySelector('button')!.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.advanceTimersByTimeAsync(150)
    const menu = document.querySelector('.v-popper__popper--shown')!
    menu.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.advanceTimersByTimeAsync(500)
    expect(menu.classList.contains('v-popper__popper--shown')).toBe(true)
    expect(menu.classList.contains('v-popper__popper--show-to')).toBe(true)
  } finally {
    app.unmount()
    host.remove()
    vi.useRealTimers()
  }
})
