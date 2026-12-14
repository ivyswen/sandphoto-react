/**
 * 检测像素数据中是否存在半透明/透明像素
 */
export function hasAlphaTransparency(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) {
      return true;
    }
  }
  return false;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

/**
 * 从照片左上角与右上角安全边缘采样，取中位数估计纯色背景基准颜色
 */
export function estimateBackgroundColor(
  data: Uint8ClampedArray,
  width: number,
  height: number
): RgbColor {
  const cornerW = Math.max(1, Math.min(12, Math.floor(width * 0.12)));
  const cornerH = Math.max(1, Math.min(12, Math.floor(height * 0.12)));

  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];

  const collect = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] > 0) {
      rs.push(data[idx]);
      gs.push(data[idx + 1]);
      bs.push(data[idx + 2]);
    }
  };

  for (let y = 0; y < cornerH; y++) {
    for (let x = 0; x < cornerW; x++) {
      collect(x, y);
      if (width - 1 - x >= cornerW) {
        collect(width - 1 - x, y);
      }
    }
  }

  if (rs.length === 0) {
    return { r: 255, g: 255, b: 255 };
  }

  const median = (arr: number[]) => {
    arr.sort((a, b) => a - b);
    return arr[Math.floor(arr.length / 2)];
  };

  return {
    r: median(rs),
    g: median(gs),
    b: median(bs),
  };
}

function colorDistance(
  data: Uint8ClampedArray,
  pixelIndex: number,
  bg: RgbColor
): number {
  const offset = pixelIndex * 4;
  const dr = data[offset] - bg.r;
  const dg = data[offset + 1] - bg.g;
  const db = data[offset + 2] - bg.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * 基于边缘洪泛填充的纯色背景容差抠图（带边缘羽化过渡），返回新的 RGBA 数据
 */
export function removeSolidBackground(
  sourceData: Uint8ClampedArray,
  width: number,
  height: number,
  options: { tolerance: number; feather?: number }
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(sourceData);
  const totalPixels = width * height;
  if (totalPixels === 0) {
    return result;
  }

  const tolerance = Math.max(1, options.tolerance);
  const feather = Math.max(0, options.feather ?? Math.round(tolerance * 0.35));
  const maxDistance = tolerance + feather;
  const bg = estimateBackgroundColor(sourceData, width, height);

  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx] !== 0) return;
    const dist = colorDistance(sourceData, idx, bg);
    if (dist <= maxDistance) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // 从上边、左边与右边（上 85% 区域，避免白色衣领从底边被误连通）发起洪泛
  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
  }
  const sideEnd = Math.max(1, Math.floor(height * 0.85));
  for (let y = 1; y < sideEnd; y++) {
    tryEnqueue(0, y);
    if (width > 1) {
      tryEnqueue(width - 1, y);
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const dist = colorDistance(sourceData, idx, bg);
    const alphaOffset = idx * 4 + 3;
    const origAlpha = result[alphaOffset];

    if (dist <= tolerance) {
      result[alphaOffset] = 0;
    } else if (feather > 0) {
      const ratio = (dist - tolerance) / feather;
      const nextAlpha = Math.round(origAlpha * Math.min(1, Math.max(0, ratio)));
      result[alphaOffset] = Math.min(origAlpha, nextAlpha);
    }

    // 仅在容差内的核心背景像素继续向外扩散，防止羽化边缘穿透前景轮廓
    if (dist <= tolerance) {
      const x = idx % width;
      const y = (idx - x) / width;
      if (x > 0) tryEnqueue(x - 1, y);
      if (x + 1 < width) tryEnqueue(x + 1, y);
      if (y > 0) tryEnqueue(x, y - 1);
      if (y + 1 < height) tryEnqueue(x, y + 1);
    }
  }

  return result;
}
