import { type KeyboardEvent, type ReactNode, useRef } from 'react'

export interface DexPageProps {
  /** The screen's title: read out, and given the focus when the screen comes in. It is not drawn: the bar of steps says where one is. */
  title: string
  /** The bar across the top: the steps. */
  steps: ReactNode
  /** The keys along the bottom. */
  foot: ReactNode
  /** Something has come over the screen: what is under it cannot be pressed, tabbed to or read. */
  covered?: boolean
  /** Where the bar is a row of tabs: the part's id, and the id of the tab that shows it. */
  panel?: { id: string; tab: string } | undefined
  children: ReactNode
}

/**
 * A bottom screen of the Pokédex (decision 287): the steps across the top,
 * what the step holds in the middle, the keys along the bottom. The two bars
 * stay while a screen changes; what is between them and the keys come and go.
 * What comes over the screen (a `Tray`) is put after it, on the same screen.
 */
export function DexPage({ title, steps, foot, covered = false, panel, children }: DexPageProps) {
  return (
    <div className="dn-dex-page" inert={covered}>
      {steps}
      <div className="dn-dex-body" {...(panel ? { role: 'tabpanel', id: panel.id, 'aria-labelledby': panel.tab } : {})}>
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {title}
        </h2>
        {children}
      </div>
      <div className="dn-dex-foot">{foot}</div>
    </div>
  )
}

export interface StepBarStep<Id extends string> {
  id: Id
  /** Its name, read out: the bar shows its icon alone. */
  name: string
  icon: ReactNode
  /** It has what it needs. Steps only: tabs have no lamp. */
  done: boolean
  /** It can be gone to. */
  open: boolean
}

export interface StepBarProps<Id extends string> {
  /** What the bar is, for assistive technology. */
  label: string
  steps: readonly StepBarStep<Id>[]
  current: Id
  onStep: (step: Id) => void
  /** The way out of the Pokédex, at the bar's start: its spoken name and what it does. */
  back: { label: string; onBack: () => void }
  /**
   * Parts to look at in any order, not steps of a making: a row of tabs, each
   * with no lamp, the part being looked at lit. `ids` names each tab and the
   * part it shows, so that the part says which tab it belongs to.
   */
  tabs?: { ids: (id: Id) => string; panel: string } | undefined
}

/**
 * The steps of the Pokédex, across the top of its bottom screen (decision
 * 289): one key a step, with its icon, the one being done lit; a press goes to
 * any step that is open. A lamp under each icon is on once the step has what
 * it needs. Before them, the way out.
 *
 * As tabs, the arrows, Home and End move between them without opening one, as
 * the screen opened changes whole; Enter, Space or a press opens it.
 */
export function StepBar<Id extends string>({ label, steps, current, onStep, back, tabs }: StepBarProps<Id>) {
  const list = useRef<HTMLOListElement>(null)
  /** Moves the focus to another tab, round the row. */
  const focusTab = (index: number): void => {
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    if (!buttons?.length) return
    buttons[(index + buttons.length) % buttons.length]?.focus()
  }
  // Tabs are no way through anything: their bar is not a landmark.
  const Bar = tabs ? 'div' : 'nav'
  return (
    <Bar className={`dn-dex-steps${tabs ? ' dn-dex-steps--tabs' : ''}`} aria-label={tabs ? undefined : label}>
      <button type="button" className="dn-dex-back" aria-label={back.label} data-sound="back" onClick={back.onBack} />
      <ol ref={list} className="dn-dex-steps__list" role={tabs ? 'tablist' : undefined} aria-label={tabs ? label : undefined}>
        {steps.map((step, index) => (
          <li key={step.id} role={tabs ? 'presentation' : undefined}>
            <button
              type="button"
              className={`dn-dex-step${step.done && !tabs ? ' dn-dex-step--done' : ''}`}
              aria-label={step.name}
              {...(tabs
                ? {
                    role: 'tab',
                    id: tabs.ids(step.id),
                    'aria-selected': step.id === current,
                    'aria-controls': tabs.panel,
                    tabIndex: step.id === current ? 0 : -1,
                    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
                      if (event.key === 'ArrowRight') focusTab(index + 1)
                      else if (event.key === 'ArrowLeft') focusTab(index - 1)
                      else if (event.key === 'Home') focusTab(0)
                      else if (event.key === 'End') focusTab(steps.length - 1)
                      else return
                      event.preventDefault()
                    },
                  }
                : { 'aria-current': step.id === current ? ('step' as const) : undefined })}
              disabled={!step.open && step.id !== current}
              onClick={() => {
                if (step.id !== current) onStep(step.id)
              }}
            >
              <span className="dn-dex-step__icon">{step.icon}</span>
            </button>
          </li>
        ))}
      </ol>
    </Bar>
  )
}
