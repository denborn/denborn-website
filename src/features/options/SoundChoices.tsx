import { useId } from 'react'
import { useMessages } from '../../i18n'
import { SOUND_KINDS, pickVolume, setMute, setVolume, useSoundChoices } from '../../sound/volume'
import { OptionButton } from '../../ui/controls'
import { NumberField } from '../../ui/forms'

/**
 * The device's sound (decisions 440 and 442): one key mutes everything at
 * once, then the music, the effects, the cries and the interface each have a
 * volume from 0 to 10. A change is heard at once.
 */
export function SoundChoices() {
  const t = useMessages().options
  const { mute, volumes } = useSoundChoices()
  const title = useId()
  return (
    <div role="group" aria-labelledby={title} className="dn-entry">
      <span id={title} className="dn-label">
        {t.sound}
      </span>
      <p className="dn-note">{t.soundHint}</p>
      <div className="dn-row">
        <OptionButton selected={mute === 'muted'} onClick={() => setMute(mute === 'muted' ? 'heard' : 'muted')}>
          {t.muteAll}
        </OptionButton>
      </div>
      {SOUND_KINDS.map((kind) => (
        <NumberField
          key={kind}
          label={t.volumes[kind]}
          value={Number(volumes[kind])}
          min={0}
          max={10}
          onChange={(value) => setVolume(kind, pickVolume(String(value)))}
          lowerLabel={t.quieter[kind]}
          raiseLabel={t.louder[kind]}
        />
      ))}
    </div>
  )
}
