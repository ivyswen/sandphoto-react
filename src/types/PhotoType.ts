export interface PhotoType {
  id: string;
  name: string;
  widthCm: number;
  heightCm: number;
  category?: string;
}

export interface ContainerType {
  id: string;
  name: string;
  widthCm: number;
  heightCm: number;
}

export interface BackgroundOption {
  id: string;
  name: string;
  color: string;
  description: string;
}

export type LineStyle = 'solid' | 'dashed' | 'crop-marks';

export type GapPreset = 'none' | 'normal' | 'wide';

export type ExportFormat = 'jpeg' | 'png';

export type RotationAngle = 0 | 90 | 180 | 270;

export interface CropAreaPixels {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropConfig {
  sx: number;
  sy: number;
  sWidth: number;
  sHeight: number;
  rotation?: RotationAngle;
}

export interface MattingConfig {
  enabled: boolean;
  tolerance: number;
  feather: number;
}

export interface LayoutTilePosition {
  x: number;
  y: number;
  row: number;
  col: number;
}

export interface LayoutSpec {
  containerWidthPx: number;
  containerHeightPx: number;
  containerWidthCm: number;
  containerHeightCm: number;
  rotatedContainer: boolean;
  photoWidthPx: number;
  photoHeightPx: number;
  photosPerRow: number;
  photosPerColumn: number;
  count: number;
  marginX: number;
  marginY: number;
  gapX: number;
  gapY: number;
  positions: LayoutTilePosition[];
}
