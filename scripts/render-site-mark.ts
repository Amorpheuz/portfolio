import { createRequire } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'
import { Renderer } from '@takumi-rs/core'
import sharp from 'sharp'
// Node resolves no extensions, so the runnable script spells this import in full.
import {
  siteMarkFontFamily,
  siteMarkFontFile,
  siteMarkGround,
  faviconIcoPath,
  faviconIcoSizes,
  siteMark,
  siteMarkColour,
  siteMarkScale,
  faviconPngPath,
  faviconPngSizes,
  siteMarkRenderedEdge
} from '../contracts/site-mark.contract.ts'

/**
 * Draws the Site mark and writes every committed favicon from it.
 *
 * The mark does not change when the content does, so it is rendered once and
 * committed rather than drawn by the build the way a Social card is. This is what to
 * run when the mark, the Palette or the face changes; `site-mark.contract.ts` states
 * everything it draws and `tests/contracts/site-mark-contract.test.ts` holds the
 * committed files to it.
 *
 *   node scripts/render-site-mark.ts
 */

const repositoryRoot = new URL('../', import.meta.url)

/**
 * The mark at its rendered size, as RGBA pixels.
 *
 * It is set with the same renderer and the same vendored face as the Social card, and
 * for the same reason: the face is resolved from a package specifier, which nothing
 * outside the bundler can fetch, so it is handed over as bytes. A renderer left to find
 * its own face draws in a fallback sans and fails nothing.
 */
async function drawMark(): Promise<Buffer> {
  const require = createRequire(import.meta.url)
  const renderer = new Renderer()

  await renderer.registerFont({
    name: siteMarkFontFamily,
    data: await readFile(require.resolve(siteMarkFontFile)),
    weight: 400,
    style: 'normal'
  })

  return renderer.render({
    type: 'container',
    style: {
      width: siteMarkRenderedEdge,
      height: siteMarkRenderedEdge,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: siteMarkGround
    },
    children: [{
      type: 'text',
      text: siteMark,
      style: {
        fontFamily: siteMarkFontFamily,
        fontSize: siteMarkRenderedEdge * siteMarkScale,
        fontWeight: 400,
        lineHeight: 1,
        color: siteMarkColour
      }
    }]
  }, { width: siteMarkRenderedEdge, height: siteMarkRenderedEdge, format: 'png' })
}

/**
 * One PNG at one edge length, reduced from the drawn mark.
 *
 * Lanczos is named rather than left to the default because it is the part of this that
 * makes a 16px serif readable: it keeps a thin stroke as a grey pixel instead of
 * dropping it, and a mark whose serifs have been dropped is a different typeface.
 */
async function reduce(drawn: Buffer, edge: number): Promise<Buffer> {
  return sharp(drawn).resize(edge, edge, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer()
}

/**
 * An ICO container holding each given PNG whole.
 *
 * The format is a 6-byte header, one 16-byte directory entry per image, then the images
 * themselves. An entry records an edge of 256 as 0, which no size here reaches, and
 * carries each image's byte length and offset — so the payloads may be PNGs rather than
 * the bitmaps the format was written for, which is what every browser now reads and
 * what keeps the three sizes down to a few kilobytes.
 */
function icoContaining(images: readonly { edge: number, bytes: Buffer }[]): Buffer {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)

  const directory = Buffer.alloc(16 * images.length)
  let offset = header.length + directory.length

  for (const [index, { edge, bytes }] of images.entries()) {
    const entry = 16 * index

    directory.writeUInt8(edge, entry)
    directory.writeUInt8(edge, entry + 1)
    // No colour palette, no reserved value, one colour plane, 32 bits per pixel.
    directory.writeUInt8(0, entry + 2)
    directory.writeUInt8(0, entry + 3)
    directory.writeUInt16LE(1, entry + 4)
    directory.writeUInt16LE(32, entry + 6)
    directory.writeUInt32LE(bytes.length, entry + 8)
    directory.writeUInt32LE(offset, entry + 12)

    offset += bytes.length
  }

  return Buffer.concat([header, directory, ...images.map(({ bytes }) => bytes)])
}

async function renderSiteMark(): Promise<void> {
  const drawn = await drawMark()

  for (const edge of faviconPngSizes) {
    await writeFile(new URL(faviconPngPath(edge), repositoryRoot), await reduce(drawn, edge))
  }

  const icoImages = await Promise.all(
    faviconIcoSizes.map(async edge => ({ edge, bytes: await reduce(drawn, edge) }))
  )

  await writeFile(new URL(faviconIcoPath, repositoryRoot), icoContaining(icoImages))
}

await renderSiteMark()

console.log(`Wrote the mark at ${[...faviconPngSizes].join(', ')} and ${faviconIcoPath}.`)
