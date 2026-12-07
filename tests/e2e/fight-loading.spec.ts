import { expect, test } from '@playwright/test'
import { openTools, said } from './fighting.ts'
import { readyToLaunch } from './hosting.ts'

// The game master's phone has no service worker: every file comes from the network, where the test can hold one back.
test.use({ serviceWorkers: 'block' })

test('a fight whose place has not come is covered by the loading screen after its entry, and shows the place and its commands once it comes; a picture that cannot come is MissingNo. (decisions 526, 530 and 558)', async ({ page: gm }) => {
  let release = (): void => undefined
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  // The place's models and textures wait; both Pokémon's pictures (two Pikachu) cannot be had.
  await gm.route('**/scenes/**', async (route) => {
    await held
    await route.continue()
  })
  await gm.route(/\/sprites\/.*pikachu/, (route) => route.abort())
  await readyToLaunch(gm)

  await gm.getByRole('button', { name: 'LAUNCH' }).click()
  await said(gm, 'What will Pikachu do?', 30_000)
  // Both screens are the app's loading screen, as any other (decision 558): the ball and its word on the bottom one, over the commands.
  const loading = gm.getByText('Loading…', { exact: true })
  await expect(loading).toBeVisible()
  const tools = gm.getByRole('button', { name: /^TOOLS/ })
  await expect(tools.click({ trial: true, timeout: 1_000 })).rejects.toThrow()

  release()
  // The place comes; the pictures that could not be had are MissingNo., the loading screen goes, and the commands are there.
  await expect(loading).toBeHidden({ timeout: 30_000 })
  await expect(gm.locator('.dn-fight-scene[data-whole]')).toBeAttached()
  await openTools(gm, 'The quarry · Round 1')
})
