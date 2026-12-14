import { describe, expect, it } from 'vitest';
import { patchJpegDpiBytes, patchPngDpiBytes } from './dpiMetadata';

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

describe('dpiMetadata', () => {
  it('patches existing JFIF APP0 segment with 300 DPI', () => {
    const jpegWithApp0 = new Uint8Array([
      0xff, 0xd8, // SOI
      0xff, 0xe0, 0x00, 0x10, // APP0 len=16
      0x4a, 0x46, 0x49, 0x46, 0x00, // JFIF\0
      0x01, 0x01, // version
      0x00, // units = 0 (aspect only)
      0x00, 0x01, // X = 1
      0x00, 0x01, // Y = 1
      0x00, 0x00, // thumb
      0xff, 0xd9, // EOI
    ]);

    const patched = patchJpegDpiBytes(jpegWithApp0, 300);
    expect(patched.length).toBe(jpegWithApp0.length);
    expect(patched[13]).toBe(1); // inches
    expect(readUint16BE(patched, 14)).toBe(300);
    expect(readUint16BE(patched, 16)).toBe(300);
  });

  it('inserts JFIF APP0 segment when missing after SOI', () => {
    const jpegWithoutApp0 = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9]);

    const patched = patchJpegDpiBytes(jpegWithoutApp0, 300);
    expect(patched.length).toBe(jpegWithoutApp0.length + 18);
    expect(patched[2]).toBe(0xff);
    expect(patched[3]).toBe(0xe0);
    expect(patched[13]).toBe(1);
    expect(readUint16BE(patched, 14)).toBe(300);
    expect(readUint16BE(patched, 16)).toBe(300);
  });

  it('inserts pHYs chunk with 300 DPI (11811 px/m) into PNG bytes', () => {
    // 最小合法 PNG: 8字节签名 + 25字节 IHDR + 12字节 IEND
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      // IHDR (len=13)
      0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52,
      0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00,
      0x90, 0x77, 0x53, 0xde,
      // IEND
      0x00, 0x00, 0x00, 0x00,
      0x49, 0x45, 0x4e, 0x44,
      0xae, 0x42, 0x60, 0x82,
    ]);

    const patched = patchPngDpiBytes(png, 300);
    expect(patched.length).toBe(png.length + 21);

    // offset 33 应为 pHYs 块
    expect(String.fromCharCode(patched[37], patched[38], patched[39], patched[40])).toBe('pHYs');
    expect(readUint32BE(patched, 41)).toBe(11811);
    expect(readUint32BE(patched, 45)).toBe(11811);
    expect(patched[49]).toBe(1);

    // 再次写入应替换而非重复插入
    const patchedTwice = patchPngDpiBytes(patched, 600);
    expect(patchedTwice.length).toBe(patched.length);
    expect(readUint32BE(patchedTwice, 41)).toBe(Math.round(600 / 0.0254));
  });
});
