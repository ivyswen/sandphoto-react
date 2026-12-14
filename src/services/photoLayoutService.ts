import {
  BackgroundOption,
  ContainerType,
  CropConfig,
  ExportFormat,
  GapPreset,
  LayoutSpec,
  LineStyle,
  MattingConfig,
  PhotoType,
  RotationAngle,
} from '../types/PhotoType';
import { attachDpiMetadata } from '../utils/dpiMetadata';
import { hasAlphaTransparency, removeSolidBackground } from '../utils/imageMatting';
import { calculateOptimalLayoutSpec, cmToPixels, DEFAULT_DPI } from '../utils/layoutCalculator';

export interface RenderLayoutOptions {
  containerType: ContainerType;
  photoType: PhotoType;
  lineColor: string;
  lineStyle: LineStyle;
  gapPreset: GapPreset;
  background?: BackgroundOption;
  applyBackground?: boolean;
}

export interface RenderedLayoutResult {
  blob: Blob;
  url: string;
  spec: LayoutSpec;
}

function getCanvas2dContext(
  canvas: HTMLCanvasElement,
  willReadFrequently = false
): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { alpha: true, willReadFrequently });
  if (!ctx) {
    throw new Error('无法获取 Canvas 2D 上下文');
  }
  return ctx;
}

function createRotatedSourceCanvas(
  image: HTMLImageElement,
  rotation: RotationAngle
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const swap = rotation === 90 || rotation === 270;
  canvas.width = swap ? image.naturalHeight || image.height : image.naturalWidth || image.width;
  canvas.height = swap ? image.naturalWidth || image.width : image.naturalHeight || image.height;

  const ctx = getCanvas2dContext(canvas);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, format: ExportFormat): Promise<Blob> {
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('导出图片 Blob 失败'));
          return;
        }
        resolve(blob);
      },
      mime,
      format === 'jpeg' ? 0.96 : undefined
    );
  });
}

function drawCutLines(
  ctx: CanvasRenderingContext2D,
  spec: LayoutSpec,
  lineColor: string,
  lineStyle: LineStyle,
  gapPreset: GapPreset
): void {
  if (!lineColor || lineColor === 'transparent' || spec.count === 0) {
    return;
  }

  ctx.save();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 1.5;

  if (lineStyle === 'dashed') {
    ctx.setLineDash([8, 6]);
  }

  const {
    positions,
    photoWidthPx,
    photoHeightPx,
    photosPerRow,
    photosPerColumn,
    gapX,
    gapY,
    marginX,
    marginY,
    containerWidthPx,
    containerHeightPx,
  } = spec;

  if (lineStyle === 'crop-marks') {
    const tick = 10;
    for (const pos of positions) {
      const left = pos.x;
      const right = pos.x + photoWidthPx;
      const top = pos.y;
      const bottom = pos.y + photoHeightPx;

      ctx.beginPath();
      // 左上角
      ctx.moveTo(left - tick, top);
      ctx.lineTo(left, top);
      ctx.lineTo(left, top - tick);
      // 右上角
      ctx.moveTo(right + tick, top);
      ctx.lineTo(right, top);
      ctx.lineTo(right, top - tick);
      // 左下角
      ctx.moveTo(left - tick, bottom);
      ctx.lineTo(left, bottom);
      ctx.lineTo(left, bottom + tick);
      // 右下角
      ctx.moveTo(right + tick, bottom);
      ctx.lineTo(right, bottom);
      ctx.lineTo(right, bottom + tick);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (gapPreset === 'none') {
    // 无间隙模式下：在相纸外边距处画对准裁切延伸线 + 内部接缝线
    for (let col = 0; col <= photosPerRow; col++) {
      const x = marginX + col * photoWidthPx;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, containerHeightPx);
      ctx.stroke();
    }
    for (let row = 0; row <= photosPerColumn; row++) {
      const y = marginY + row * photoHeightPx;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(containerWidthPx, y);
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  // 标准/宽间距模式：在相邻照片间隙中心绘制裁切线
  for (const pos of positions) {
    if (pos.col < photosPerRow - 1) {
      const lineX = pos.x + photoWidthPx + gapX / 2;
      ctx.beginPath();
      ctx.moveTo(lineX, pos.y);
      ctx.lineTo(lineX, pos.y + photoHeightPx);
      ctx.stroke();
    }

    if (pos.row < photosPerColumn - 1) {
      const lineY = pos.y + photoHeightPx + gapY / 2;
      ctx.beginPath();
      ctx.moveTo(pos.x, lineY);
      ctx.lineTo(pos.x + photoWidthPx, lineY);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export class PhotoLayoutService {
  private sourceImage: HTMLImageElement | null = null;
  private rawCroppedData: ImageData | null = null;
  private effectiveCroppedData: ImageData | null = null;
  private targetSize: { width: number; height: number } | null = null;
  private hasSourceTransparency = false;

  getSourceImage(): HTMLImageElement | null {
    return this.sourceImage;
  }

  hasCroppedImage(): boolean {
    return this.effectiveCroppedData !== null && this.targetSize !== null;
  }

  hasTransparency(): boolean {
    return this.hasSourceTransparency;
  }

  reset(): void {
    this.sourceImage = null;
    this.rawCroppedData = null;
    this.effectiveCroppedData = null;
    this.targetSize = null;
    this.hasSourceTransparency = false;
  }

  /**
   * 仅在已加载图片上检测透明度（无需重复解码 Image）
   */
  detectTransparentBackground(image: HTMLImageElement): boolean {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (width === 0 || height === 0) return false;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = getCanvas2dContext(canvas, true);
    ctx.drawImage(image, 0, 0);
    const imageData = ctx.getImageData(0, 0, width, height);
    this.hasSourceTransparency = hasAlphaTransparency(imageData.data);
    return this.hasSourceTransparency;
  }

  /**
   * 按居中规则从源图初始化单张证件照裁剪数据
   */
  initializeWithImage(sourceImage: HTMLImageElement, targetType: PhotoType): CropConfig {
    const width = cmToPixels(targetType.widthCm, DEFAULT_DPI);
    const height = cmToPixels(targetType.heightCm, DEFAULT_DPI);
    this.targetSize = { width, height };
    this.sourceImage = sourceImage;

    const imgW = sourceImage.naturalWidth || sourceImage.width;
    const imgH = sourceImage.naturalHeight || sourceImage.height;
    const sourceAspectRatio = imgW / imgH;
    const targetAspectRatio = width / height;

    let sx = 0;
    let sy = 0;
    let sWidth = imgW;
    let sHeight = imgH;

    if (sourceAspectRatio > targetAspectRatio) {
      sWidth = imgH * targetAspectRatio;
      sx = (imgW - sWidth) / 2;
    } else {
      sHeight = imgW / targetAspectRatio;
      sy = (imgH - sHeight) / 2;
    }

    const cropConfig: CropConfig = { sx, sy, sWidth, sHeight, rotation: 0 };
    this.applyCropToTarget(cropConfig, sourceImage);
    return cropConfig;
  }

  /**
   * 根据裁剪框和旋转角度提取目标像素数据
   */
  applyCropToTarget(cropConfig: CropConfig, sourceImage: HTMLImageElement): void {
    if (!this.targetSize) {
      throw new Error('未设置目标证件照尺寸');
    }

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = this.targetSize.width;
    tempCanvas.height = this.targetSize.height;
    const tempCtx = getCanvas2dContext(tempCanvas, true);
    tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);

    const rotation = cropConfig.rotation ?? 0;
    const drawSource: CanvasImageSource =
      rotation === 0 ? sourceImage : createRotatedSourceCanvas(sourceImage, rotation);

    tempCtx.drawImage(
      drawSource,
      cropConfig.sx,
      cropConfig.sy,
      cropConfig.sWidth,
      cropConfig.sHeight,
      0,
      0,
      this.targetSize.width,
      this.targetSize.height
    );

    const imageData = tempCtx.getImageData(0, 0, this.targetSize.width, this.targetSize.height);
    this.rawCroppedData = imageData;
    this.effectiveCroppedData = imageData;
    this.sourceImage = sourceImage;
  }

  /**
   * 应用纯色容差抠图（若开启）并更新有效前景像素
   */
  applyMatting(matting: MattingConfig): void {
    if (!this.rawCroppedData) {
      return;
    }
    if (!matting.enabled) {
      this.effectiveCroppedData = this.rawCroppedData;
      return;
    }

    const nextPixels = removeSolidBackground(
      this.rawCroppedData.data,
      this.rawCroppedData.width,
      this.rawCroppedData.height,
      { tolerance: matting.tolerance, feather: matting.feather }
    );
    const copied = new Uint8ClampedArray(nextPixels.length);
    copied.set(nextPixels);
    this.effectiveCroppedData = new ImageData(
      copied,
      this.rawCroppedData.width,
      this.rawCroppedData.height
    );
  }

  private createSinglePhotoTileCanvas(
    background?: BackgroundOption,
    applyBackground = false
  ): HTMLCanvasElement {
    if (!this.effectiveCroppedData || !this.targetSize) {
      throw new Error('暂无已裁剪的照片数据');
    }

    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = this.targetSize.width;
    tileCanvas.height = this.targetSize.height;
    const tileCtx = getCanvas2dContext(tileCanvas);

    // 仅在有透明通道或启用抠图换底时，为单张证件照铺底色（绝不污染整张相纸）
    tileCtx.fillStyle = applyBackground && background ? background.color : '#FFFFFF';
    tileCtx.fillRect(0, 0, tileCanvas.width, tileCanvas.height);

    const fgCanvas = document.createElement('canvas');
    fgCanvas.width = this.targetSize.width;
    fgCanvas.height = this.targetSize.height;
    const fgCtx = getCanvas2dContext(fgCanvas);
    fgCtx.putImageData(this.effectiveCroppedData, 0, 0);

    tileCtx.drawImage(fgCanvas, 0, 0);
    return tileCanvas;
  }

  /**
   * 渲染单张证件照预览（Blob URL）
   */
  async createSinglePreview(
    background?: BackgroundOption,
    applyBackground = false
  ): Promise<string> {
    const tileCanvas = this.createSinglePhotoTileCanvas(background, applyBackground);
    const blob = await canvasToBlob(tileCanvas, 'png');
    return URL.createObjectURL(blob);
  }

  /**
   * 计算并绘制完整相纸排版图，并注入 300 DPI 元数据
   */
  async renderLayout(
    options: RenderLayoutOptions,
    exportFormat: ExportFormat = 'jpeg'
  ): Promise<RenderedLayoutResult> {
    if (!this.effectiveCroppedData || !this.targetSize) {
      throw new Error('请先上传并裁剪照片');
    }

    const spec = calculateOptimalLayoutSpec(
      options.photoType,
      options.containerType,
      options.gapPreset,
      DEFAULT_DPI
    );

    if (spec.count === 0) {
      throw new Error('所选证件照尺寸大于打印相纸尺寸，无法排版');
    }

    const sheetCanvas = document.createElement('canvas');
    sheetCanvas.width = spec.containerWidthPx;
    sheetCanvas.height = spec.containerHeightPx;
    const ctx = getCanvas2dContext(sheetCanvas);

    // 相纸底色始终保持纯白，避免非白证件照底色污染整张相纸
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

    const tileCanvas = this.createSinglePhotoTileCanvas(
      options.background,
      options.applyBackground
    );

    for (const pos of spec.positions) {
      ctx.drawImage(tileCanvas, pos.x, pos.y);
    }

    drawCutLines(ctx, spec, options.lineColor, options.lineStyle, options.gapPreset);

    const rawBlob = await canvasToBlob(sheetCanvas, exportFormat);
    const blob = await attachDpiMetadata(rawBlob, exportFormat, DEFAULT_DPI);
    const url = URL.createObjectURL(blob);
    return { blob, url, spec };
  }
}
