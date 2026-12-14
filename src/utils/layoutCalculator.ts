import {
  ContainerType,
  GapPreset,
  LayoutSpec,
  LayoutTilePosition,
  PhotoType,
} from '../types/PhotoType';

export const CM_PER_INCH = 2.54;
export const DEFAULT_DPI = 300;

export const GAP_PRESET_PX: Record<GapPreset, number> = {
  none: 0,
  normal: 12,
  wide: 24,
};

/**
 * 将厘米尺寸转换为指定 DPI 下的像素数（四舍五入以保证物理尺寸精度）
 */
export function cmToPixels(cm: number, dpi: number = DEFAULT_DPI): number {
  if (cm <= 0 || dpi <= 0) {
    return 0;
  }
  return Math.round((cm * dpi) / CM_PER_INCH);
}

/**
 * 计算单边可容纳的照片数量（修正旧算法多余计入尾部间距的问题）
 */
export function calculateAxisCapacity(
  containerPx: number,
  itemPx: number,
  gapPx: number
): number {
  if (containerPx <= 0 || itemPx <= 0 || containerPx < itemPx) {
    return 0;
  }
  if (gapPx <= 0) {
    return Math.floor(containerPx / itemPx);
  }
  return Math.floor((containerPx + gapPx) / (itemPx + gapPx));
}

function buildGridSpec(
  containerWidthCm: number,
  containerHeightCm: number,
  rotatedContainer: boolean,
  photoWidthPx: number,
  photoHeightPx: number,
  gapPreset: GapPreset,
  dpi: number
): LayoutSpec {
  const containerWidthPx = cmToPixels(containerWidthCm, dpi);
  const containerHeightPx = cmToPixels(containerHeightCm, dpi);
  const desiredGap = GAP_PRESET_PX[gapPreset];

  const photosPerRow = calculateAxisCapacity(containerWidthPx, photoWidthPx, desiredGap);
  const photosPerColumn = calculateAxisCapacity(containerHeightPx, photoHeightPx, desiredGap);
  const count = photosPerRow * photosPerColumn;

  const totalPhotosWidth = photosPerRow * photoWidthPx;
  const totalPhotosHeight = photosPerColumn * photoHeightPx;

  let marginX = 0;
  let marginY = 0;
  let gapX = 0;
  let gapY = 0;

  if (count > 0) {
    if (gapPreset === 'none') {
      // 无间隙模式：照片紧贴排列，整体居中
      gapX = 0;
      gapY = 0;
      marginX = (containerWidthPx - totalPhotosWidth) / 2;
      marginY = (containerHeightPx - totalPhotosHeight) / 2;
    } else {
      // 有间隙模式：外边距与照片间距保持均匀
      gapX = (containerWidthPx - totalPhotosWidth) / (photosPerRow + 1);
      gapY = (containerHeightPx - totalPhotosHeight) / (photosPerColumn + 1);
      marginX = gapX;
      marginY = gapY;
    }
  }

  const positions: LayoutTilePosition[] = [];
  for (let row = 0; row < photosPerColumn; row++) {
    for (let col = 0; col < photosPerRow; col++) {
      positions.push({
        x: marginX + col * (photoWidthPx + gapX),
        y: marginY + row * (photoHeightPx + gapY),
        row,
        col,
      });
    }
  }

  return {
    containerWidthPx,
    containerHeightPx,
    containerWidthCm,
    containerHeightCm,
    rotatedContainer,
    photoWidthPx,
    photoHeightPx,
    photosPerRow,
    photosPerColumn,
    count,
    marginX,
    marginY,
    gapX,
    gapY,
    positions,
  };
}

/**
 * 计算最优网格排版布局（自动对比相纸横竖方向，选取可排版数量更多的方向）
 */
export function calculateOptimalLayoutSpec(
  photoType: PhotoType,
  containerType: ContainerType,
  gapPreset: GapPreset = 'normal',
  dpi: number = DEFAULT_DPI
): LayoutSpec {
  const photoWidthPx = cmToPixels(photoType.widthCm, dpi);
  const photoHeightPx = cmToPixels(photoType.heightCm, dpi);

  const normalSpec = buildGridSpec(
    containerType.widthCm,
    containerType.heightCm,
    false,
    photoWidthPx,
    photoHeightPx,
    gapPreset,
    dpi
  );

  const rotatedSpec = buildGridSpec(
    containerType.heightCm,
    containerType.widthCm,
    true,
    photoWidthPx,
    photoHeightPx,
    gapPreset,
    dpi
  );

  if (rotatedSpec.count > normalSpec.count) {
    return rotatedSpec;
  }
  return normalSpec;
}
