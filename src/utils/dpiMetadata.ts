import { ExportFormat } from '../types/PhotoType';
import { DEFAULT_DPI } from './layoutCalculator';

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 8) & 0xff;
  target[offset + 1] = value & 0xff;
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

/**
 * 向 JPEG 字节流写入 JFIF APP0 DPI 元数据（units=1 表示像素/英寸）
 */
export function patchJpegDpiBytes(bytes: Uint8Array, dpi: number = DEFAULT_DPI): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return bytes;
  }

  // 检查 SOI 紧接着是否是 JFIF APP0 段 (FF E0 len_hi len_lo 'J' 'F' 'I' 'F' 0x00)
  if (
    bytes.length >= 18 &&
    bytes[2] === 0xff &&
    bytes[3] === 0xe0 &&
    bytes[6] === 0x4a && // J
    bytes[7] === 0x46 && // F
    bytes[8] === 0x49 && // I
    bytes[9] === 0x46 && // F
    bytes[10] === 0x00
  ) {
    const out = new Uint8Array(bytes);
    out[13] = 1; // units: dots per inch
    writeUint16BE(out, 14, dpi);
    writeUint16BE(out, 16, dpi);
    return out;
  }

  // 未找到 JFIF APP0 段时，在 SOI (FF D8) 之后插入标准 18 字节 APP0 段
  const app0 = new Uint8Array(18);
  app0[0] = 0xff;
  app0[1] = 0xe0;
  writeUint16BE(app0, 2, 16); // length excluding marker
  app0[4] = 0x4a; // J
  app0[5] = 0x46; // F
  app0[6] = 0x49; // I
  app0[7] = 0x46; // F
  app0[8] = 0x00;
  app0[9] = 1; // major version
  app0[10] = 1; // minor version
  app0[11] = 1; // units: dpi
  writeUint16BE(app0, 12, dpi);
  writeUint16BE(app0, 14, dpi);
  app0[16] = 0; // Xthumbnail
  app0[17] = 0; // Ythumbnail

  const out = new Uint8Array(bytes.length + app0.length);
  out.set(bytes.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(bytes.subarray(2), 2 + app0.length);
  return out;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function isPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 33) return false;
  return PNG_SIGNATURE.every((b, idx) => bytes[idx] === b);
}

/**
 * 向 PNG 字节流写入 pHYs 物理像素密度块（unit=1 表示像素/米）
 */
export function patchPngDpiBytes(bytes: Uint8Array, dpi: number = DEFAULT_DPI): Uint8Array {
  if (!isPngSignature(bytes)) {
    return bytes;
  }

  const ppm = Math.round(dpi / 0.0254); // 300 DPI -> 11811 px/m
  const chunk = new Uint8Array(4 + 4 + 9 + 4);
  writeUint32BE(chunk, 0, 9); // data length
  // chunk type 'pHYs'
  chunk[4] = 0x70;
  chunk[5] = 0x48;
  chunk[6] = 0x59;
  chunk[7] = 0x73;
  writeUint32BE(chunk, 8, ppm); // X pixels per unit
  writeUint32BE(chunk, 12, ppm); // Y pixels per unit
  chunk[16] = 1; // unit specifier: meter
  const chunkCrc = crc32(chunk.subarray(4, 17));
  writeUint32BE(chunk, 17, chunkCrc);

  // 遍历 chunks 查找是否已有 pHYs，若无则插在 IHDR（固定在 offset 33 结束）之后
  let offset = 8;
  let ihdrEnd = -1;
  while (offset + 12 <= bytes.length) {
    const length =
      ((bytes[offset] << 24) |
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3]) >>>
      0;
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );
    const nextOffset = offset + 12 + length;
    if (nextOffset > bytes.length) {
      return bytes;
    }

    if (type === 'IHDR') {
      ihdrEnd = nextOffset;
    } else if (type === 'pHYs') {
      const out = new Uint8Array(bytes.length - (nextOffset - offset) + chunk.length);
      out.set(bytes.subarray(0, offset), 0);
      out.set(chunk, offset);
      out.set(bytes.subarray(nextOffset), offset + chunk.length);
      return out;
    } else if (type === 'IDAT' || type === 'IEND') {
      break;
    }
    offset = nextOffset;
  }

  if (ihdrEnd === -1) {
    return bytes;
  }

  const out = new Uint8Array(bytes.length + chunk.length);
  out.set(bytes.subarray(0, ihdrEnd), 0);
  out.set(chunk, ihdrEnd);
  out.set(bytes.subarray(ihdrEnd), ihdrEnd + chunk.length);
  return out;
}

/**
 * 为 Blob 注入 300 DPI 打印密度元数据
 */
export async function attachDpiMetadata(
  blob: Blob,
  format: ExportFormat,
  dpi: number = DEFAULT_DPI
): Promise<Blob> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const patched =
    format === 'png' ? patchPngDpiBytes(bytes, dpi) : patchJpegDpiBytes(bytes, dpi);
  const normalizedBytes = new Uint8Array(patched);
  return new Blob([normalizedBytes], { type: format === 'png' ? 'image/png' : 'image/jpeg' });
}
