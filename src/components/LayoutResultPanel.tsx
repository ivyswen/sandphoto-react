import React from 'react';
import { Crop, Download, Image as ImageIcon, Loader2, Printer } from 'lucide-react';
import { ExportFormat, LayoutSpec, PhotoType } from '../types/PhotoType';

interface LayoutResultPanelProps {
  previewUrl: string | null;
  processedImageUrl: string | null;
  layoutSpec: LayoutSpec | null;
  selectedPhotoType: PhotoType;
  exportFormat: ExportFormat;
  isProcessing: boolean;
  onOpenCropper: () => void;
  onExportFormatChange: (format: ExportFormat) => void;
  onPrint: () => void;
  onDownload: () => void;
}

export const LayoutResultPanel: React.FC<LayoutResultPanelProps> = ({
  previewUrl,
  processedImageUrl,
  layoutSpec,
  selectedPhotoType,
  exportFormat,
  isProcessing,
  onOpenCropper,
  onExportFormatChange,
  onPrint,
  onDownload,
}) => {
  if (!previewUrl && !processedImageUrl) {
    return (
      <div className="text-center py-10 border border-dashed border-gray-200 rounded-lg bg-gray-50/40">
        <ImageIcon className="w-12 h-12 mx-auto text-gray-300 mb-3" />
        <p className="text-sm text-gray-500">上传照片后将自动生成单张预览与排版图</p>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-12 gap-5 items-start">
      {/* 单张裁剪预览 */}
      {previewUrl && (
        <div className="md:col-span-4 border border-gray-200 rounded-lg p-4 bg-gray-50/40 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-900">单张证件照预览</h3>
            <span className="text-xs text-gray-400">
              {selectedPhotoType.widthCm}×{selectedPhotoType.heightCm} cm
            </span>
          </div>
          <div className="flex justify-center bg-white border border-gray-200 rounded-md p-3">
            <img
              src={previewUrl}
              alt="单张证件照预览"
              className="max-h-52 w-auto object-contain shadow-sm"
            />
          </div>
          <button
            type="button"
            onClick={onOpenCropper}
            className="w-full py-2 px-3 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
          >
            <Crop className="w-4 h-4" />
            重新裁剪 / 旋转
          </button>
        </div>
      )}

      {/* 排版结果与导出 */}
      <div className={previewUrl ? 'md:col-span-8' : 'md:col-span-12'}>
        <div className="border border-gray-200 rounded-lg p-4 space-y-4 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                排版结果
                {layoutSpec && (
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">
                    {layoutSpec.photosPerRow}×{layoutSpec.photosPerColumn} 共 {layoutSpec.count} 张
                  </span>
                )}
              </h3>
              {layoutSpec && (
                <p className="text-xs text-gray-500 mt-0.5">
                  输出规格 {layoutSpec.containerWidthCm}×{layoutSpec.containerHeightCm} cm · 300 DPI
                  {layoutSpec.rotatedContainer ? '（已自动旋转相纸以容纳更多照片）' : ''}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-gray-200 bg-gray-100 p-0.5">
                {(['jpeg', 'png'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onExportFormatChange(fmt)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      exportFormat === fmt
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    {fmt.toUpperCase()}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onPrint}
                disabled={!processedImageUrl || isProcessing}
                className="flex items-center px-3.5 py-2 text-sm font-medium text-white bg-blue-500 rounded-lg hover:bg-blue-600 disabled:bg-gray-300 transition-colors"
              >
                <Printer className="w-4 h-4 mr-1.5" />
                1:1 打印
              </button>
              <button
                type="button"
                onClick={onDownload}
                disabled={!processedImageUrl || isProcessing}
                className="flex items-center px-3.5 py-2 text-sm font-medium text-white bg-green-500 rounded-lg hover:bg-green-600 disabled:bg-gray-300 transition-colors"
              >
                <Download className="w-4 h-4 mr-1.5" />
                下载
              </button>
            </div>
          </div>

          <div className="relative flex justify-center items-center bg-gray-100 rounded-md p-3 min-h-[240px]">
            {isProcessing && (
              <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-10 rounded-md">
                <span className="flex items-center text-sm font-medium text-gray-700">
                  <Loader2 className="w-5 h-5 animate-spin mr-2 text-blue-500" />
                  正在生成 300 DPI 排版...
                </span>
              </div>
            )}
            {processedImageUrl ? (
              <img
                src={processedImageUrl}
                alt="证件照排版结果"
                className="max-w-full max-h-[540px] h-auto rounded shadow-sm bg-white"
              />
            ) : (
              <span className="text-sm text-gray-400">正在等待排版输出...</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
