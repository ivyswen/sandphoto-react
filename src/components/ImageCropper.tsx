import React, { useCallback, useState } from 'react';
import Cropper from 'react-easy-crop';
import type { Area, Point } from 'react-easy-crop';
import { Check, RotateCw, X } from 'lucide-react';
import { CropAreaPixels, RotationAngle } from '../types/PhotoType';

interface ImageCropperProps {
  imageUrl: string;
  aspectRatio: number;
  initialRotation?: RotationAngle;
  onCropComplete: (croppedAreaPixels: CropAreaPixels, rotation: RotationAngle) => void;
  onCancel: () => void;
}

export const ImageCropper: React.FC<ImageCropperProps> = ({
  imageUrl,
  aspectRatio,
  initialRotation = 0,
  onCropComplete,
  onCancel,
}) => {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState<RotationAngle>(initialRotation);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<CropAreaPixels | null>(null);

  const handleCropComplete = useCallback((_: Area, areaPixels: Area) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleRotate90 = () => {
    setRotation((prev) => (((prev + 90) % 360) as RotationAngle));
  };

  const handleSave = () => {
    if (croppedAreaPixels) {
      onCropComplete(croppedAreaPixels, rotation);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl overflow-hidden flex flex-col shadow-2xl">
        <div className="px-5 py-3.5 border-b flex justify-between items-center">
          <h2 className="text-lg font-semibold text-gray-900">裁剪与旋转照片</h2>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500"
            aria-label="关闭裁剪窗口"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-grow relative h-[58vh] bg-gray-900">
          <Cropper
            image={imageUrl}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={aspectRatio}
            onCropChange={setCrop}
            onCropComplete={handleCropComplete}
            onZoomChange={setZoom}
            objectFit="contain"
          />
        </div>

        <div className="px-5 py-3.5 border-t flex flex-wrap gap-3 justify-between items-center bg-gray-50">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">缩放:</label>
              <input
                type="range"
                value={zoom}
                min={1}
                max={3}
                step={0.05}
                aria-label="缩放比例"
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-28 sm:w-36 accent-blue-500"
              />
            </div>
            <button
              type="button"
              onClick={handleRotate90}
              className="px-3 py-1.5 text-sm bg-white border border-gray-300 hover:bg-gray-100 rounded-lg text-gray-700 font-medium flex items-center gap-1.5 transition-colors"
            >
              <RotateCw className="w-4 h-4" />
              旋转 90° ({rotation}°)
            </button>
          </div>

          <div className="flex space-x-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-100 rounded-lg text-gray-700 text-sm font-medium transition-colors"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!croppedAreaPixels}
              className="px-4 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 rounded-lg text-white text-sm font-medium transition-colors flex items-center"
            >
              <Check className="w-4 h-4 mr-1.5" />
              确认裁剪
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
