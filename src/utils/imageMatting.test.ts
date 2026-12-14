import { describe, expect, it } from 'vitest';
import { hasAlphaTransparency, removeSolidBackground } from './imageMatting';

function setPixel(
  data: Uint8ClampedArray,
  width: number,
  x: number,
  y: number,
  rgba: [number, number, number, number]
): void {
  const offset = (y * width + x) * 4;
  data[offset] = rgba[0];
  data[offset + 1] = rgba[1];
  data[offset + 2] = rgba[2];
  data[offset + 3] = rgba[3];
}

describe('imageMatting', () => {
  it('detects alpha transparency accurately', () => {
    const opaque = new Uint8ClampedArray([255, 255, 255, 255, 10, 20, 30, 255]);
    const transparent = new Uint8ClampedArray([255, 255, 255, 255, 10, 20, 30, 200]);

    expect(hasAlphaTransparency(opaque)).toBe(false);
    expect(hasAlphaTransparency(transparent)).toBe(true);
  });

  it('removes edge-connected solid background while preserving center subject', () => {
    // 5x5 纯白背景图，中心 3x3 为深色人物头像与底部衣领
    const width = 5;
    const height = 5;
    const pixels = new Uint8ClampedArray(width * height * 4);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        setPixel(pixels, width, x, y, [255, 255, 255, 255]);
      }
    }

    // 中心深色区域（含一个内部封闭白色像素不应被底部/外部穿透）
    for (let y = 1; y <= 4; y++) {
      for (let x = 1; x <= 3; x++) {
        setPixel(pixels, width, x, y, [40, 40, 40, 255]);
      }
    }
    // 底部中央模拟白衬衫像素 (2, 4)
    setPixel(pixels, width, 2, 4, [255, 255, 255, 255]);

    const matted = removeSolidBackground(pixels, width, height, { tolerance: 25, feather: 0 });

    // 左上角背景被清除
    expect(matted[3]).toBe(0);
    // 中心前景保留
    expect(matted[(2 * width + 2) * 4 + 3]).toBe(255);
    // 底部被深色衣领包围的白衬衫像素保留（未被底边误洪泛）
    expect(matted[(4 * width + 2) * 4 + 3]).toBe(255);
  });
});
