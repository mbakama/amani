import { BadRequestException } from '@nestjs/common';
import { open, unlink } from 'fs/promises';
import { extname } from 'path';

export function matchesMediaSignature(header: Buffer, extension: string): boolean {
  const ascii = (start: number, end: number) => header.toString('ascii', start, end);
  switch (extension) {
    case '.mp3': return ascii(0, 3) === 'ID3' ||
      (header.length > 3 && header[0] === 0xff && (header[1] & 0xe0) === 0xe0 &&
        (header[1] & 0x06) !== 0 && (header[2] & 0xf0) !== 0xf0);
    case '.wav': return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE';
    case '.ogg': return ascii(0, 4) === 'OggS';
    case '.mp4':
    case '.m4a': return header.length >= 12 && ascii(4, 8) === 'ftyp';
    case '.webm': return header.length >= 4 && header.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) &&
      header.includes(Buffer.from('webm'));
    default: return false;
  }
}

export async function validateMediaFile(file: Express.Multer.File) {
  const handle = await open(file.path, 'r');
  let valid = false;
  try {
    const header = Buffer.alloc(4096);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    valid = matchesMediaSignature(header.subarray(0, bytesRead), extname(file.filename));
  } finally {
    await handle.close();
  }
  if (!valid) {
    await unlink(file.path);
    throw new BadRequestException('Le contenu du fichier ne correspond pas au format audio/video annonce.');
  }
}
