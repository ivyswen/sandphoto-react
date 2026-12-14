import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  BACKGROUND_OPTIONS,
  CONTAINER_TYPES,
  DEFAULT_CONTAINER_TYPE,
  DEFAULT_PHOTO_TYPE,
  PHOTO_TYPES,
} from '../data/presets';
import { PhotoLayoutService } from '../services/photoLayoutService';
import { printLayoutImage } from '../services/printService';
import {
  BackgroundOption,
  ContainerType,
  CropAreaPixels,
  ExportFormat,
  GapPreset,
  LayoutSpec,
  LineStyle,
  MattingConfig,
  PhotoType,
  RotationAngle,
} from '../types/PhotoType';

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = url;
  });
}

function revokeUrl(url: string | null): void {
  if (url && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
}

export function usePhotoLayout() {
  const serviceRef = useRef<PhotoLayoutService | null>(null);
  if (!serviceRef.current) {
    serviceRef.current = new PhotoLayoutService();
  }
  const service = serviceRef.current;

  const [selectedPhotoType, setSelectedPhotoType] = useState<PhotoType>(DEFAULT_PHOTO_TYPE);
  const [selectedContainerType, setSelectedContainerType] =
    useState<ContainerType>(DEFAULT_CONTAINER_TYPE);
  const [lineColor, setLineColor] = useState<string>('#000000');
  const [lineStyle, setLineStyle] = useState<LineStyle>('solid');
  const [gapPreset, setGapPreset] = useState<GapPreset>('normal');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('jpeg');

  const [hasTransparentBackground, setHasTransparentBackground] = useState(false);
  const [matting, setMatting] = useState<MattingConfig>({
    enabled: false,
    tolerance: 35,
    feather: 12,
  });
  const [selectedBackground, setSelectedBackground] = useState<BackgroundOption>(
    BACKGROUND_OPTIONS[0]
  );

  const [originalImageUrl, setOriginalImageUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [processedImageUrl, setProcessedImageUrl] = useState<string | null>(null);
  const [layoutSpec, setLayoutSpec] = useState<LayoutSpec | null>(null);
  const [rotation, setRotation] = useState<RotationAngle>(0);
  const [showCropper, setShowCropper] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const renderSeqRef = useRef(0);
  const urlsRef = useRef<{
    original: string | null;
    preview: string | null;
    processed: string | null;
  }>({ original: null, preview: null, processed: null });

  const replaceOriginalUrl = useCallback((next: string | null) => {
    revokeUrl(urlsRef.current.original);
    urlsRef.current.original = next;
    setOriginalImageUrl(next);
  }, []);

  const replacePreviewUrl = useCallback((next: string | null) => {
    revokeUrl(urlsRef.current.preview);
    urlsRef.current.preview = next;
    setPreviewUrl(next);
  }, []);

  const replaceProcessedUrl = useCallback((next: string | null) => {
    revokeUrl(urlsRef.current.processed);
    urlsRef.current.processed = next;
    setProcessedImageUrl(next);
  }, []);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      revokeUrl(urls.original);
      revokeUrl(urls.preview);
      revokeUrl(urls.processed);
    };
  }, []);

  const regenerateOutputs = useCallback(
    async (params: {
      photoType: PhotoType;
      containerType: ContainerType;
      lineColor: string;
      lineStyle: LineStyle;
      gapPreset: GapPreset;
      exportFormat: ExportFormat;
      background: BackgroundOption;
      applyBg: boolean;
    }) => {
      if (!service.hasCroppedImage()) {
        return;
      }

      const seq = ++renderSeqRef.current;
      setIsProcessing(true);
      setError(null);

      try {
        const [nextPreviewUrl, layoutResult] = await Promise.all([
          service.createSinglePreview(params.background, params.applyBg),
          service.renderLayout(
            {
              photoType: params.photoType,
              containerType: params.containerType,
              lineColor: params.lineColor,
              lineStyle: params.lineStyle,
              gapPreset: params.gapPreset,
              background: params.background,
              applyBackground: params.applyBg,
            },
            params.exportFormat
          ),
        ]);

        if (seq !== renderSeqRef.current) {
          revokeUrl(nextPreviewUrl);
          revokeUrl(layoutResult.url);
          return;
        }

        replacePreviewUrl(nextPreviewUrl);
        replaceProcessedUrl(layoutResult.url);
        setLayoutSpec(layoutResult.spec);
      } catch (err) {
        if (seq !== renderSeqRef.current) return;
        const message = err instanceof Error ? err.message : '排版生成失败';
        setError(message);
        toast.error(message);
      } finally {
        if (seq === renderSeqRef.current) {
          setIsProcessing(false);
        }
      }
    },
    [replacePreviewUrl, replaceProcessedUrl, service]
  );

  const currentApplyBg = hasTransparentBackground || matting.enabled;

  const handleImageUpload = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;

      const objectUrl = URL.createObjectURL(file);
      replaceOriginalUrl(objectUrl);
      replacePreviewUrl(null);
      replaceProcessedUrl(null);
      setLayoutSpec(null);
      setRotation(0);
      setError(null);
      setShowCropper(false);

      const resetMatting: MattingConfig = { enabled: false, tolerance: 35, feather: 12 };
      setMatting(resetMatting);

      try {
        const img = await loadImage(objectUrl);
        const isTransparent =
          file.type === 'image/png' || file.type === 'image/webp'
            ? service.detectTransparentBackground(img)
            : false;

        setHasTransparentBackground(isTransparent);
        if (isTransparent) {
          toast.success('检测到透明背景，可直接选择预设背景色');
        }

        service.initializeWithImage(img, selectedPhotoType);

        const sourceAspect = (img.naturalWidth || img.width) / (img.naturalHeight || img.height);
        const targetAspect = selectedPhotoType.widthCm / selectedPhotoType.heightCm;
        if (Math.abs(sourceAspect - targetAspect) > 0.02) {
          setShowCropper(true);
          toast('照片比例与所选证件照不一致，请调整裁剪区域');
        }

        await regenerateOutputs({
          photoType: selectedPhotoType,
          containerType: selectedContainerType,
          lineColor,
          lineStyle,
          gapPreset,
          exportFormat,
          background: selectedBackground,
          applyBg: isTransparent,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : '读取图片失败';
        setError(message);
        toast.error(message);
      }
    },
    [
      exportFormat,
      gapPreset,
      lineColor,
      lineStyle,
      regenerateOutputs,
      replaceOriginalUrl,
      replacePreviewUrl,
      replaceProcessedUrl,
      selectedBackground,
      selectedContainerType,
      selectedPhotoType,
      service,
    ]
  );

  const handleCropComplete = useCallback(
    async (croppedAreaPixels: CropAreaPixels, nextRotation: RotationAngle) => {
      const sourceImage = service.getSourceImage();
      if (!sourceImage) {
        toast.error('请先上传照片');
        return;
      }

      setShowCropper(false);
      setRotation(nextRotation);

      service.applyCropToTarget(
        {
          sx: croppedAreaPixels.x,
          sy: croppedAreaPixels.y,
          sWidth: croppedAreaPixels.width,
          sHeight: croppedAreaPixels.height,
          rotation: nextRotation,
        },
        sourceImage
      );

      if (matting.enabled && !hasTransparentBackground) {
        service.applyMatting(matting);
      }

      await regenerateOutputs({
        photoType: selectedPhotoType,
        containerType: selectedContainerType,
        lineColor,
        lineStyle,
        gapPreset,
        exportFormat,
        background: selectedBackground,
        applyBg: currentApplyBg,
      });
      toast.success('裁剪与排版已更新');
    },
    [
      currentApplyBg,
      exportFormat,
      gapPreset,
      hasTransparentBackground,
      lineColor,
      lineStyle,
      matting,
      regenerateOutputs,
      selectedBackground,
      selectedContainerType,
      selectedPhotoType,
      service,
    ]
  );

  const applyPhotoType = useCallback(
    async (nextType: PhotoType) => {
      setSelectedPhotoType(nextType);
      setShowCropper(false);
      setRotation(0);

      const sourceImage = service.getSourceImage();
      if (!sourceImage) return;

      service.initializeWithImage(sourceImage, nextType);
      if (matting.enabled && !hasTransparentBackground) {
        service.applyMatting(matting);
      }

      const sourceAspect =
        (sourceImage.naturalWidth || sourceImage.width) /
        (sourceImage.naturalHeight || sourceImage.height);
      const targetAspect = nextType.widthCm / nextType.heightCm;
      if (Math.abs(sourceAspect - targetAspect) > 0.02) {
        setShowCropper(true);
      }

      await regenerateOutputs({
        photoType: nextType,
        containerType: selectedContainerType,
        lineColor,
        lineStyle,
        gapPreset,
        exportFormat,
        background: selectedBackground,
        applyBg: currentApplyBg,
      });
    },
    [
      currentApplyBg,
      exportFormat,
      gapPreset,
      hasTransparentBackground,
      lineColor,
      lineStyle,
      matting,
      regenerateOutputs,
      selectedBackground,
      selectedContainerType,
      service,
    ]
  );

  const handlePhotoTypeChange = useCallback(
    (typeId: string) => {
      const found = PHOTO_TYPES.find((item) => item.id === typeId);
      if (found) {
        void applyPhotoType(found);
      }
    },
    [applyPhotoType]
  );

  const handleCustomPhotoType = useCallback(
    (widthCm: number, heightCm: number) => {
      const customType: PhotoType = {
        id: 'custom-photo',
        name: `自定义 (${widthCm}×${heightCm}cm)`,
        widthCm,
        heightCm,
        category: '自定义',
      };
      void applyPhotoType(customType);
    },
    [applyPhotoType]
  );

  const applyContainerType = useCallback(
    async (nextContainer: ContainerType) => {
      setSelectedContainerType(nextContainer);
      await regenerateOutputs({
        photoType: selectedPhotoType,
        containerType: nextContainer,
        lineColor,
        lineStyle,
        gapPreset,
        exportFormat,
        background: selectedBackground,
        applyBg: currentApplyBg,
      });
    },
    [
      currentApplyBg,
      exportFormat,
      gapPreset,
      lineColor,
      lineStyle,
      regenerateOutputs,
      selectedBackground,
      selectedPhotoType,
    ]
  );

  const handleContainerTypeChange = useCallback(
    (typeId: string) => {
      const found = CONTAINER_TYPES.find((item) => item.id === typeId);
      if (found) {
        void applyContainerType(found);
      }
    },
    [applyContainerType]
  );

  const handleCustomContainerType = useCallback(
    (widthCm: number, heightCm: number) => {
      const customContainer: ContainerType = {
        id: 'custom-container',
        name: `自定义相纸 (${widthCm}×${heightCm}cm)`,
        widthCm,
        heightCm,
      };
      void applyContainerType(customContainer);
    },
    [applyContainerType]
  );

  const handleLineColorChange = useCallback(
    (color: string) => {
      if (color === lineColor) return;
      setLineColor(color);
      void regenerateOutputs({
        photoType: selectedPhotoType,
        containerType: selectedContainerType,
        lineColor: color,
        lineStyle,
        gapPreset,
        exportFormat,
        background: selectedBackground,
        applyBg: currentApplyBg,
      });
    },
    [
      currentApplyBg,
      exportFormat,
      gapPreset,
      lineColor,
      lineStyle,
      regenerateOutputs,
      selectedBackground,
      selectedContainerType,
      selectedPhotoType,
    ]
  );

  const handleLineStyleChange = useCallback(
    (nextStyle: LineStyle) => {
      if (nextStyle === lineStyle) return;
      setLineStyle(nextStyle);
      void regenerateOutputs({
        photoType: selectedPhotoType,
        containerType: selectedContainerType,
        lineColor,
        lineStyle: nextStyle,
        gapPreset,
        exportFormat,
        background: selectedBackground,
        applyBg: currentApplyBg,
      });
    },
    [
      currentApplyBg,
      exportFormat,
      gapPreset,
      lineColor,
      lineStyle,
      regenerateOutputs,
      selectedBackground,
      selectedContainerType,
      selectedPhotoType,
    ]
  );

  const handleGapPresetChange = useCallback(
    (nextGap: GapPreset) => {
      if (nextGap === gapPreset) return;
      setGapPreset(nextGap);
      void regenerateOutputs({
        photoType: selectedPhotoType,
        containerType: selectedContainerType,
        lineColor,
        lineStyle,
        gapPreset: nextGap,
        exportFormat,
        background: selectedBackground,
        applyBg: currentApplyBg,
      });
    },
    [
      currentApplyBg,
      exportFormat,
      gapPreset,
      lineColor,
      lineStyle,
      regenerateOutputs,
      selectedBackground,
      selectedContainerType,
      selectedPhotoType,
    ]
  );

  const handleExportFormatChange = useCallback(
    (nextFormat: ExportFormat) => {
      if (nextFormat === exportFormat) return;
      setExportFormat(nextFormat);
      void regenerateOutputs({
        photoType: selectedPhotoType,
        containerType: selectedContainerType,
        lineColor,
        lineStyle,
        gapPreset,
        exportFormat: nextFormat,
        background: selectedBackground,
        applyBg: currentApplyBg,
      });
    },
    [
      currentApplyBg,
      exportFormat,
      gapPreset,
      lineColor,
      lineStyle,
      regenerateOutputs,
      selectedBackground,
      selectedContainerType,
      selectedPhotoType,
    ]
  );

  const handleBackgroundChange = useCallback(
    (background: BackgroundOption) => {
      setSelectedBackground(background);
      void regenerateOutputs({
        photoType: selectedPhotoType,
        containerType: selectedContainerType,
        lineColor,
        lineStyle,
        gapPreset,
        exportFormat,
        background,
        applyBg: hasTransparentBackground || matting.enabled,
      });
    },
    [
      exportFormat,
      gapPreset,
      hasTransparentBackground,
      lineColor,
      lineStyle,
      matting.enabled,
      regenerateOutputs,
      selectedContainerType,
      selectedPhotoType,
    ]
  );

  const handleMattingChange = useCallback(
    (nextMatting: MattingConfig) => {
      setMatting(nextMatting);
      if (!service.hasCroppedImage()) return;

      service.applyMatting(nextMatting);
      void regenerateOutputs({
        photoType: selectedPhotoType,
        containerType: selectedContainerType,
        lineColor,
        lineStyle,
        gapPreset,
        exportFormat,
        background: selectedBackground,
        applyBg: hasTransparentBackground || nextMatting.enabled,
      });
    },
    [
      exportFormat,
      gapPreset,
      hasTransparentBackground,
      lineColor,
      lineStyle,
      regenerateOutputs,
      selectedBackground,
      selectedContainerType,
      selectedPhotoType,
      service,
    ]
  );

  const handleDownload = useCallback(() => {
    if (!processedImageUrl || !layoutSpec) return;

    const ext = exportFormat === 'png' ? 'png' : 'jpg';
    const fileName = `${layoutSpec.count}x_${selectedPhotoType.name}_${selectedContainerType.name}.${ext}`.replace(
      /\s+/g,
      '_'
    );
    const link = document.createElement('a');
    link.href = processedImageUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`已导出 300 DPI ${ext.toUpperCase()} 文件`);
  }, [exportFormat, layoutSpec, processedImageUrl, selectedContainerType.name, selectedPhotoType.name]);

  const handlePrint = useCallback(async () => {
    if (!processedImageUrl || !layoutSpec) return;
    try {
      await printLayoutImage(
        processedImageUrl,
        layoutSpec.containerWidthCm,
        layoutSpec.containerHeightCm
      );
      toast.success('正在调起 1:1 物理尺寸打印');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '打印失败');
    }
  }, [layoutSpec, processedImageUrl]);

  return {
    photoTypes: PHOTO_TYPES,
    containerTypes: CONTAINER_TYPES,
    backgroundOptions: BACKGROUND_OPTIONS,
    selectedPhotoType,
    selectedContainerType,
    lineColor,
    lineStyle,
    gapPreset,
    exportFormat,
    hasTransparentBackground,
    matting,
    selectedBackground,
    originalImageUrl,
    previewUrl,
    processedImageUrl,
    layoutSpec,
    rotation,
    showCropper,
    isProcessing,
    error,
    setShowCropper,
    handleImageUpload,
    handleCropComplete,
    handlePhotoTypeChange,
    handleCustomPhotoType,
    handleContainerTypeChange,
    handleCustomContainerType,
    handleLineColorChange,
    handleLineStyleChange,
    handleGapPresetChange,
    handleExportFormatChange,
    handleBackgroundChange,
    handleMattingChange,
    handleDownload,
    handlePrint,
  };
}
