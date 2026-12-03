/**
 * What an image actually plays, read out of its own bytes.
 *
 * The delivery's most expensive claim is that six animated recordings survived being
 * re-encoded, and it is the one claim a saving actively argues against: flattening an
 * animation to its first frame reports the largest saving in the corpus and publishes a
 * still picture. So this reads the containers directly rather than asking the encoder
 * what it thinks it wrote — an encoder that mis-reports its own output cannot fool a
 * reader that never asks it.
 *
 * Frame counts are not comparable across the two formats and are not meant to be. The
 * WebP encoder merges consecutive identical frames and adds their delays together, so a
 * 252-frame GIF is written as 242 frames that play for exactly as long. Duration is
 * therefore the invariant worth holding, and the frame count is what separates a
 * merged animation from a flattened one.
 */

export interface Animation {
  /** How many frames the file holds. A still picture holds one. */
  frames: number
  /** How long the whole animation plays, in milliseconds. */
  durationMs: number
}

/**
 * A GIF's frames and duration.
 *
 * Frames are Image Descriptor blocks (`0x2C`); each one's delay comes from the Graphic
 * Control Extension (`0x21 0xF9`) that precedes it, in hundredths of a second. The
 * blocks are walked rather than scanned for, because a colour table's bytes can spell
 * any marker and only the walk knows where one block ends.
 */
export function gifAnimation(bytes: Buffer): Animation {
  if (bytes.subarray(0, 3).toString('ascii') !== 'GIF') {
    throw new Error('Not a GIF')
  }

  // The logical screen descriptor, then its global colour table where the packed field
  // says one is present.
  const packed = bytes[10]!
  let at = 13 + (packed & 0x80 ? 3 * (2 ** ((packed & 0x07) + 1)) : 0)

  let frames = 0
  let durationMs = 0
  let pendingDelay = 0

  /** A chain of length-prefixed sub-blocks, ending at a zero length. */
  const skipSubBlocks = () => {
    while (at < bytes.length && bytes[at] !== 0) {
      at += bytes[at]! + 1
    }
    at += 1
  }

  while (at < bytes.length) {
    const marker = bytes[at]!

    if (marker === 0x3B) {
      break
    }

    if (marker === 0x21) {
      const label = bytes[at + 1]!
      at += 2

      if (label === 0xF9) {
        // Graphic Control Extension: one 4-byte block whose delay applies to the frame
        // that follows it.
        pendingDelay = bytes.readUInt16LE(at + 2) * 10
      }

      skipSubBlocks()
      continue
    }

    if (marker === 0x2C) {
      frames += 1
      durationMs += pendingDelay
      pendingDelay = 0

      const local = bytes[at + 9]!
      // The descriptor, its local colour table, then the LZW minimum code size.
      at += 10 + (local & 0x80 ? 3 * (2 ** ((local & 0x07) + 1)) : 0) + 1
      skipSubBlocks()
      continue
    }

    throw new Error(`Unreadable GIF block 0x${marker.toString(16)} at ${at}`)
  }

  return { frames, durationMs }
}

/**
 * A WebP's frames and duration.
 *
 * An animated WebP is a RIFF file whose frames are `ANMF` chunks, each carrying its own
 * duration in the low 24 bits of the 3 bytes at offset 12. A still WebP has no `ANMF`
 * chunk at all, which is the shape a flattened animation arrives in and is reported
 * here as the one frame it is.
 */
export function webpAnimation(bytes: Buffer): Animation {
  if (bytes.subarray(0, 4).toString('ascii') !== 'RIFF' || bytes.subarray(8, 12).toString('ascii') !== 'WEBP') {
    throw new Error('Not a WebP')
  }

  let at = 12
  let frames = 0
  let durationMs = 0

  while (at + 8 <= bytes.length) {
    const chunk = bytes.subarray(at, at + 4).toString('ascii')
    const size = bytes.readUInt32LE(at + 4)
    const payload = at + 8

    if (chunk === 'ANMF') {
      frames += 1
      durationMs += bytes.readUIntLE(payload + 12, 3)
    }

    // Every chunk is padded to an even length.
    at = payload + size + (size % 2)
  }

  return frames === 0 ? { frames: 1, durationMs: 0 } : { frames, durationMs }
}
