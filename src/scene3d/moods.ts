/**
 * How each place looks in each weather (decision 514): its clear noon, from its file (`places.ts`), turned by the weather's
 * sky, sun, haze, wind and what falls or blows. Colours are sRGB; numbers are against a clear noon. Denborn's own, proposals
 * on the board.
 */
import type { Mood, Particles } from './place.ts'
import { type SceneName, placeNamed } from './places.ts'

export type { Mood, Particles }

export type Weather = 'clear' | 'rain' | 'heavy-rain' | 'hail' | 'snow' | 'sandstorm' | 'sun' | 'fog' | 'winds'
export const WEATHERS: readonly Weather[] = ['clear', 'rain', 'heavy-rain', 'hail', 'snow', 'sandstorm', 'sun', 'fog', 'winds']

/** A grey sky: its zenith, its horizon (also the haze) and its clouds' shade. */
function grey(mood: Mood, zenith: string, horizon: string, shade: string): Mood {
  return { ...mood, zenith, horizon, haze: horizon, cloud: '#d3d9de', cloudShade: shade }
}

/** A place in a weather. */
export function moodOf(scene: SceneName, weather: Weather): Mood {
  const place = placeNamed(scene)
  const m = place.clear
  switch (weather) {
    case 'clear':
      return m
    case 'rain':
      return {
        ...grey(m, '#7d8c99', '#b9c3cb', '#7a8590'),
        sun: '#c8d2dc', sunPower: m.sunPower * 0.35, hemiSky: '#b4c2d0', hazeDensity: m.hazeDensity * 2.2, cover: 0.85, saturation: 0.85, tint: [0.95, 0.98, 1.02], wet: 1, wind: 0.55, lines: 4, shafts: 0, bloom: 0.5,
        particles: { kind: 'rain', count: 2600, speed: 26, drift: 3, size: 1, streak: 0.035, opacity: 0.6, colours: ['#c9d6e6', '#eef3f9'] },
      }
    case 'heavy-rain':
      return {
        ...grey(m, '#5d6a76', '#9ba6af', '#5d6670'),
        sun: '#b8c2cc', sunPower: m.sunPower * 0.22, hemiSky: '#a2b0be', hemi: m.hemi * 0.9, hazeDensity: m.hazeDensity * 3.2, cover: 1, saturation: 0.75, tint: [0.92, 0.96, 1.02], wet: 1, wind: 0.95, lines: 8, shafts: 0, bloom: 0.4,
        particles: { kind: 'rain', count: 6000, speed: 34, drift: 6, size: 1, streak: 0.04, opacity: 0.6, colours: ['#bccadb', '#e6edf5'] },
      }
    case 'hail':
      return {
        ...grey(m, '#8796a5', '#c4cdd5', '#7e8a96'),
        sun: '#d6dee8', sunPower: m.sunPower * 0.35, hemiSky: '#b4c2d0', hemi: m.hemi * 0.85, hazeDensity: m.hazeDensity * 2, cover: 0.9, saturation: 0.8, tint: [0.94, 0.97, 1.04], wet: 0.5, snow: 0.15, wind: 0.5, lines: 5, shafts: 0, bloom: 0.6,
        particles: { kind: 'hail', count: 2400, speed: 18, drift: 0, size: 2.6, streak: 0, opacity: 1, colours: ['#f8fbff', '#dce8f5'] },
      }
    case 'snow':
      return {
        ...grey(m, '#9fb6cc', '#e6edf3', '#b6c2ce'),
        sun: '#e8f0ff', sunPower: m.sunPower * 0.6, hemiSky: '#dfe9f5', hemiGround: '#b8c4cc', hazeDensity: m.hazeDensity * 1.5, cover: 0.8, cloud: '#f4f7fa', saturation: 0.8, tint: [0.95, 0.98, 1.05], snow: 0.6, wind: 0.3, lines: 2, shafts: 0.2, bloom: 0.8,
        particles: { kind: 'snow', count: 3200, speed: 2.4, drift: 1.6, size: 2.4, streak: 0, opacity: 0.95, colours: ['#ffffff', '#e6eeff'] },
      }
    case 'sandstorm':
      return {
        ...m,
        zenith: '#d9b47a', horizon: '#e8c890', haze: '#dcb27a', hazeDensity: m.hazeDensity * 5, cover: 0, cirrus: 0, sun: '#ffd9a0', sunPower: m.sunPower * 0.45, hemiSky: '#e8cfa0', saturation: 0.86, tint: [1.06, 0.98, 0.86], wind: 1.6, lines: 26, shafts: 0, bloom: 0.6,
        particles: { kind: 'sand', count: 5000, speed: 24, drift: 0, size: 1.4, streak: 0.025, opacity: 0.8, colours: ['#a87a44', '#fff0c8'] },
      }
    case 'sun':
      return { ...m, zenith: '#2f92dd', sun: '#fff0c4', sunPower: m.sunPower * 1.35, hazeDensity: m.hazeDensity * 0.8, cover: 0.15, saturation: m.saturation * 1.03, tint: [1.05, 1, 0.93], exposure: 1.06, shafts: m.shafts * 2.2, bloom: 1.6, wind: 0.2, lines: 3 }
    case 'fog':
      return {
        ...m,
        zenith: '#cdd5da', horizon: '#e3e7e9', haze: '#dfe4e6', hazeDensity: 0.045, cover: 1, cloud: '#eef0f2', cloudShade: '#d8dde0', sun: '#f0f2f2', sunPower: m.sunPower * 0.35, hemi: m.hemi * 1.1, saturation: 0.82, contrast: 0.95, wind: 0.08, lines: 0, shafts: 0, bloom: 0.5,
      }
    case 'winds':
      return { ...m, cover: 0.5, cloudSpeed: 6, wind: 2, lines: 30, particles: { kind: 'leaves', count: 700, speed: 9, drift: 0, size: 3, streak: 0, opacity: 1, colours: place.windLeaves } }
  }
}
