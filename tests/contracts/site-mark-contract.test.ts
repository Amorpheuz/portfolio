import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import {
  siteMarkGround,
  faviconIcoPath,
  faviconIcoSizes,
  siteMarkColour,
  faviconPngPath,
  faviconPngSizes
} from '../../contracts/site-mark.contract'

/**
 * The committed Site mark, held to the contract that draws it.
 *
 * It is the one image this repository owns, and the one it cannot check by
 * rendering a page: no test opens browser chrome. So it is read as pixels instead, and
 * the question asked of it is the one the design system actually answers — whether it
 * is drawn from the site's Palette. The mark it replaced was a navy square carrying a
 * hot pink glyph, neither of them a colour this site has ever used, and it survived the
 * whole redesign because nothing ever looked at it.
 */

const repositoryRoot = new URL('../../', import.meta.url)

function channelsOf(colour: string): [number, number, number] {
  const [, red, green, blue] = /^#(\w{2})(\w{2})(\w{2})$/.exec(colour)!

  return [red!, green!, blue!].map(channel => Number.parseInt(channel, 16)) as [number, number, number]
}

/** How far past either end of the ramp a filter's overshoot is allowed to carry a pixel. */
const rampOvershoot = 0.25

/**
 * How far one pixel sits from the ramp between the two colours the mark is drawn from.
 *
 * A two-colour mark is not two colours on a page: every edge the renderer softens is a
 * blend of the pair, so what the committed file has to hold is the *line between them*
 * rather than the pair themselves. The position along that line is taken by projection,
 * and it is the distance from the line that is measured — never the distance along it.
 *
 * That separation is the whole of the check. A resampling filter overshoots at a hard
 * edge, so a pixel lands a little lighter than the parchment or a little darker than the
 * Accent; both are further along the same ramp, in the same hue, and neither is a colour
 * from another design. A pixel that leaves the line is, which is why travel is allowed
 * generously and departure is not.
 */
function distanceFromRamp(pixel: readonly number[], from: readonly number[], to: readonly number[]): number {
  const direction = to.map((channel, index) => channel - from[index]!)
  const lengthSquared = direction.reduce((total, channel) => total + channel * channel, 0)
  const projection = pixel.reduce((total, channel, index) => total + (channel - from[index]!) * direction[index]!, 0)
  const position = Math.min(Math.max(projection / lengthSquared, -rampOvershoot), 1 + rampOvershoot)

  return Math.hypot(...pixel.map((channel, index) => channel - (from[index]! + direction[index]! * position)))
}

/**
 * How far off the ramp a pixel may sit, in channel values. It is small on purpose: the
 * pink the retired mark carried is about 168 from this ramp, and a value this size
 * still leaves no room for a second hue to be introduced quietly.
 */
const rampTolerance = 12

interface MarkReading {
  /** Every colour in the file that is not a blend of the two the mark is drawn from. */
  stray: string[]
  /**
   * What fraction of the square the letter covers, counting a pixel nearer the Accent
   * than the parchment. It is what separates a drawn mark from an empty ground, which
   * the colour check alone would pass: a blank parchment square carries no stray colour
   * at all.
   */
  inked: number
}

async function readMark(image: string | Buffer): Promise<MarkReading> {
  const ground = channelsOf(siteMarkGround)
  const mark = channelsOf(siteMarkColour)
  const { data, info } = await sharp(image).raw().toBuffer({ resolveWithObject: true })
  const stray = new Set<string>()
  let inked = 0

  for (let at = 0; at < data.length; at += info.channels) {
    const pixel = [data[at]!, data[at + 1]!, data[at + 2]!]

    if (distanceFromRamp(pixel, ground, mark) > rampTolerance) {
      stray.add(pixel.map(channel => channel.toString(16).padStart(2, '0')).join(''))
    }

    // Nearer the Accent than the parchment, channel by channel.
    const towardsMark = pixel.reduce((total, channel, index) =>
      total + Math.abs(channel - ground[index]!) - Math.abs(channel - mark[index]!), 0)

    if (towardsMark > 0) {
      inked += 1
    }
  }

  return { stray: [...stray].toSorted(), inked: inked / (info.width * info.height) }
}

/**
 * How much of the square a serif capital may cover.
 *
 * The letter is set at two thirds of the edge and a capital fills perhaps a third of
 * its own box, so the mark lands near a tenth of the square. The range is wide because
 * it is guarding against the two failures that matter — nothing drawn at all, and a
 * mark that has grown into a filled tile — rather than pinning a glyph's exact area,
 * which would fail on a face update that is not a regression.
 */
const inkedRange = { least: 0.03, most: 0.4 }

/**
 * Every image inside an ICO container, by the edge its directory entry records. The
 * entry stores 256 as 0; no size the contract publishes reaches it.
 */
function icoEntries(bytes: Buffer): { edge: number, image: Buffer }[] {
  return Array.from({ length: bytes.readUInt16LE(4) }, (_unused, index) => {
    const entry = 6 + 16 * index
    const offset = bytes.readUInt32LE(entry + 12)

    return {
      edge: bytes.readUInt8(entry) === 0 ? 256 : bytes.readUInt8(entry),
      image: bytes.subarray(offset, offset + bytes.readUInt32LE(entry + 8))
    }
  })
}

describe('Committed Site mark', () => {
  it.each(faviconPngSizes)('publishes a square %ipx mark', async (edge) => {
    const { width, height } = await sharp(new URL(faviconPngPath(edge), repositoryRoot).pathname).metadata()

    expect({ width, height }).toEqual({ width: edge, height: edge })
  })

  // The whole point of the check: a colour outside the ramp is a mark from another
  // design, and each finding names the colour so it can be recognised.
  it.each(faviconPngSizes)('draws the %ipx mark from the Palette alone', async (edge) => {
    const { stray, inked } = await readMark(new URL(faviconPngPath(edge), repositoryRoot).pathname)

    expect(stray).toEqual([])
    expect(inked).toBeGreaterThan(inkedRange.least)
    expect(inked).toBeLessThan(inkedRange.most)
  })

  it('offers the fallback mark at every size browser chrome asks for', async () => {
    const entries = icoEntries(await readFile(new URL(faviconIcoPath, repositoryRoot)))

    expect(entries.map(({ edge }) => edge)).toEqual([...faviconIcoSizes])
  })

  it('draws every size inside the fallback mark from the Palette alone', async () => {
    const entries = icoEntries(await readFile(new URL(faviconIcoPath, repositoryRoot)))

    for (const { edge, image } of entries) {
      const { width } = await sharp(image).metadata()

      const { stray, inked } = await readMark(image)

      expect({ edge, width }).toEqual({ edge, width: edge })
      expect(stray).toEqual([])
      expect(inked).toBeGreaterThan(inkedRange.least)
    }
  })
})
