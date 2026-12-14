import { describe, expect, it } from 'vitest';
import {
  calculateAxisCapacity,
  calculateOptimalLayoutSpec,
  cmToPixels,
} from './layoutCalculator';

describe('layoutCalculator', () => {
  it('converts centimeters to 300 DPI pixels accurately', () => {
    expect(cmToPixels(2.5)).toBe(295);
    expect(cmToPixels(3.5)).toBe(413);
    expect(cmToPixels(15.2)).toBe(1795);
    expect(cmToPixels(10.2)).toBe(1205);
    expect(cmToPixels(0)).toBe(0);
    expect(cmToPixels(-5)).toBe(0);
  });

  it('computes axis capacity without charging a trailing gap after the last item', () => {
    // 2 个 100px 照片 + 1 个 10px 间隙 = 210px，应当容纳 2 张而非 1 张
    expect(calculateAxisCapacity(210, 100, 10)).toBe(2);
    expect(calculateAxisCapacity(209, 100, 10)).toBe(1);
    expect(calculateAxisCapacity(200, 100, 0)).toBe(2);
    expect(calculateAxisCapacity(90, 100, 0)).toBe(0);
  });

  it('automatically rotates container orientation when it yields more photos', () => {
    const inch1 = { id: 'inch_1', name: '1寸照片', widthCm: 2.5, heightCm: 3.5 };
    const paper4R = { id: '4R', name: '6寸(4R)', widthCm: 15.2, heightCm: 10.2 };

    const spec = calculateOptimalLayoutSpec(inch1, paper4R, 'normal', 300);

    // 10.2x15.2 (3x4 = 12) 多于 15.2x10.2 (5x2 = 10)
    expect(spec.rotatedContainer).toBe(true);
    expect(spec.photosPerRow).toBe(3);
    expect(spec.photosPerColumn).toBe(4);
    expect(spec.count).toBe(12);
    expect(spec.positions).toHaveLength(12);
  });

  it('places photos edge-to-edge and centered when gapPreset is none', () => {
    const inch1 = { id: 'inch_1', name: '1寸照片', widthCm: 2.5, heightCm: 3.5 };
    const paper4R = { id: '4R', name: '6寸(4R)', widthCm: 15.2, heightCm: 10.2 };

    const spec = calculateOptimalLayoutSpec(inch1, paper4R, 'none', 300);

    expect(spec.gapX).toBe(0);
    expect(spec.gapY).toBe(0);
    expect(spec.marginX).toBeCloseTo(
      (spec.containerWidthPx - spec.photosPerRow * spec.photoWidthPx) / 2
    );
    expect(spec.marginY).toBeCloseTo(
      (spec.containerHeightPx - spec.photosPerColumn * spec.photoHeightPx) / 2
    );
    // 第 2 列紧贴第 1 列右边缘
    expect(spec.positions[1].x).toBe(spec.positions[0].x + spec.photoWidthPx);
  });

  it('returns zero count when photo is larger than container', () => {
    const huge = { id: 'huge', name: '大图', widthCm: 20, heightCm: 20 };
    const small = { id: 'small', name: '小纸', widthCm: 10, heightCm: 15 };

    const spec = calculateOptimalLayoutSpec(huge, small, 'normal', 300);
    expect(spec.count).toBe(0);
    expect(spec.positions).toEqual([]);
  });
});
