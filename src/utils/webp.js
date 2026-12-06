const KNOWN_CHUNKS = new Set(['VP8X', 'ANIM', 'ANMF', 'ALPH', 'VP8', 'VP8L', 'EXIF', 'ICCP', 'XMP']);

const AUDIO_FORMATS = [
  {
    ext: 'ogg',
    mimetype: 'audio/ogg',
    test: (buf, i) => buf.toString('latin1', i, i + 4) === 'OggS',
  },
  {
    ext: 'm4a',
    mimetype: 'audio/mp4',
    test: (buf, i) => buf.toString('latin1', i + 4, i + 8) === 'ftyp',
  },
  {
    ext: 'wav',
    mimetype: 'audio/wav',
    test: (buf, i) =>
      buf.toString('latin1', i, i + 4) === 'RIFF' && buf.toString('latin1', i + 8, i + 12) === 'WAVE',
  },
  {
    ext: 'amr',
    mimetype: 'audio/amr',
    test: (buf, i) => buf.toString('latin1', i, i + 5) === '#!AMR',
  },
  {
    ext: 'mp3',
    mimetype: 'audio/mpeg',
    test: (buf, i) => buf.toString('latin1', i, i + 3) === 'ID3',
  },
  {
    ext: 'mp3',
    mimetype: 'audio/mpeg',
    test: (buf, i) =>
      buf[i] === 0xff && [0xfa, 0xfb, 0xf2, 0xf3].includes(buf[i + 1]),
  },
  {
    ext: 'aac',
    mimetype: 'audio/aac',
    test: (buf, i) => buf[i] === 0xff && (buf[i + 1] & 0xf6) === 0xf0,
  },
];

function detectAudioAt(buf, offset) {
  if (offset < 0 || offset >= buf.length) return null;
  const remaining = buf.length - offset;
  if (remaining < 12) return null;
  for (const format of AUDIO_FORMATS) {
    try {
      if (format.test(buf, offset)) return { ext: format.ext, mimetype: format.mimetype, offset };
    } catch {
    }
  }
  return null;
}

export function isWebp(buf) {
  return (
    Buffer.isBuffer(buf) &&
    buf.length >= 12 &&
    buf.toString('latin1', 0, 4) === 'RIFF' &&
    buf.toString('latin1', 8, 12) === 'WEBP'
  );
}

export function parseWebp(buf) {
  if (!isWebp(buf)) return null;
  const chunks = [];
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString('latin1', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    const dataStart = off + 8;
    if (dataStart + size > buf.length) break;
    chunks.push({ id, size, dataStart });
    off = dataStart + size + (size % 2);
  }
  return { chunks, end: off };
}

export function webpInfo(buf) {
  const parsed = parseWebp(buf);
  if (!parsed) return null;
  const { chunks, end } = parsed;

  let width = 0;
  let height = 0;
  const vp8x = chunks.find((c) => c.id === 'VP8X');
  const vp8 = chunks.find((c) => c.id === 'VP8');
  const vp8l = chunks.find((c) => c.id === 'VP8L');
  if (vp8 && vp8.size >= 10) {
    width = buf.readUInt16LE(vp8.dataStart + 6) & 0x3fff;
    height = buf.readUInt16LE(vp8.dataStart + 8) & 0x3fff;
  } else if (vp8l && vp8l.size >= 5) {
    const bits = buf.readUInt32LE(vp8l.dataStart + 1);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else if (vp8x && vp8x.size >= 10) {
    width = buf.readUIntLE(vp8x.dataStart + 4, 3) + 1;
    height = buf.readUIntLE(vp8x.dataStart + 7, 3) + 1;
  }

  const frames = chunks.filter((c) => c.id === 'ANMF');
  let duration = 0;
  for (const frame of frames) {
    if (frame.size >= 15) duration += buf.readUIntLE(frame.dataStart + 12, 3);
  }
  const flags = vp8x && vp8x.size >= 1 ? buf[vp8x.dataStart] : 0;

  let metadata = null;
  const exif = chunks.find((c) => c.id === 'EXIF');
  if (exif) {
    const raw = buf.subarray(exif.dataStart, exif.dataStart + exif.size);
    const start = raw.indexOf(0x7b);
    if (start !== -1) {
      try {
        metadata = JSON.parse(raw.subarray(start).toString('utf8'));
      } catch {
        metadata = null;
      }
    }
  }

  return {
    width,
    height,
    frames: frames.length,
    duration,
    animated: !!(flags & 0x02),
    alpha: !!(flags & 0x10),
    metadata,
    end,
    chunks,
  };
}

export function isAnimatedWebp(buf) {
  return !!webpInfo(buf)?.animated;
}

export function extractStickerAudio(buf) {
  if (!Buffer.isBuffer(buf) || !buf.length) return null;
  const parsed = parseWebp(buf);
  if (!parsed) {
    const hit = detectAudioAt(buf, 0);
    return hit ? { ...hit, buffer: buf } : null;
  }

  for (const chunk of parsed.chunks) {
    if (KNOWN_CHUNKS.has(chunk.id)) continue;
    const hit = detectAudioAt(buf, chunk.dataStart);
    if (hit) {
      return { ...hit, buffer: buf.subarray(chunk.dataStart, chunk.dataStart + chunk.size) };
    }
  }

  if (parsed.end < buf.length) {
    const hit = detectAudioAt(buf, parsed.end);
    if (hit) return { ...hit, buffer: buf.subarray(parsed.end) };
  }

  return null;
}
