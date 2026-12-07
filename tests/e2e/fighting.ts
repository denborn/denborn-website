/** What the browser tests of a fight share: reading the message band, and the game master's own part of the touch screen. */
import { type Page, expect } from '@playwright/test'

/** The battle's message band says this, once it has typed it out whole. */
export async function said(page: Page, text: string, timeout?: number): Promise<void> {
  await expect(page.locator('.dn-message > [aria-hidden="true"]').first()).toHaveText(text, timeout === undefined ? {} : { timeout })
}

/** The game master opens TOOLS from the commands: the encounter as it stands, under its name and round. */
export async function openTools(gm: Page, heading: string, timeout?: number): Promise<void> {
  await gm.getByRole('button', { name: /^TOOLS/ }).click()
  await expect(gm.getByRole('heading', { name: heading })).toBeVisible(timeout === undefined ? {} : { timeout })
}

/**
 * From the page's first moment, and again after each reload, keeps a list of what its two screens did that a fight's start is
 * judged by: `entry` each time a fight took them (decision 362), `loading` each time the app's own loading screen came on them
 * (decision 527). Call it before the page first opens the app; read the list with `screensDid`.
 */
export async function recordScreens(page: Page): Promise<void> {
  await page.addInitScript({
    content: `(() => {
      const did = (window.__screensDid = [])
      new MutationObserver((records) => {
        for (const record of records) {
          const target = record.target
          if (record.type === 'attributes') {
            // A fight takes both screens at once: the top one's coming in is counted, once for each time.
            const slot = target.parentElement
            if (target.dataset.moving === 'fight' && !target.hasAttribute('inert') && slot && slot.matches('.dn-dual__slot:first-child')) did.push('entry')
            continue
          }
          // The app's loading screen, not a fight's own, which looks the same over the fight's screens (decision 558).
          const appLoading = '.dn-lineup--loading:not(.dn-fight-loading *)'
          for (const node of record.addedNodes) {
            if (node.nodeType === 1 && (node.matches(appLoading) || node.querySelector(appLoading))) did.push('loading')
          }
        }
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-moving'] })
    })()`,
  })
}

/** What the page's screens did since it last opened or reloaded, in order (see `recordScreens`). */
export async function screensDid(page: Page): Promise<string[]> {
  return page.evaluate<string[]>('window.__screensDid ?? []')
}
