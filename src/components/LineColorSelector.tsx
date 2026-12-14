import React from 'react';
import { LINE_COLOR_OPTIONS } from '../data/presets';
import { GapPreset, LineStyle } from '../types/PhotoType';

interface LineColorSelectorProps {
  color: string;
  lineStyle: LineStyle;
  gapPreset: GapPreset;
  onColorChange: (value: string) => void;
  onLineStyleChange: (style: LineStyle) => void;
  onGapPresetChange: (preset: GapPreset) => void;
}

const LINE_STYLE_OPTIONS: Array<{ id: LineStyle; label: string }> = [
  { id: 'solid', label: '实线' },
  { id: 'dashed', label: '虚线' },
  { id: 'crop-marks', label: '裁切角标' },
];

const GAP_OPTIONS: Array<{ id: GapPreset; label: string }> = [
  { id: 'none', label: '无间隙紧贴' },
  { id: 'normal', label: '标准间距' },
  { id: 'wide', label: '宽间距' },
];

export const LineColorSelector: React.FC<LineColorSelectorProps> = ({
  color,
  lineStyle,
  gapPreset,
  onColorChange,
  onLineStyleChange,
  onGapPresetChange,
}) => {
  const isTransparent = color === 'transparent';

  return (
    <div className="w-full space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">分割线颜色</label>
        <div className="grid grid-cols-4 gap-3">
          {LINE_COLOR_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`flex flex-col items-center p-2.5 rounded-lg border transition-all
                ${
                  color === option.value
                    ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-200'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              onClick={() => onColorChange(option.value)}
            >
              <div
                className="w-5 h-5 rounded-full mb-1"
                style={{
                  backgroundColor: option.value === 'transparent' ? 'white' : option.value,
                  border: option.value === 'transparent' ? '1px dashed #9ca3af' : '1px solid #e5e7eb',
                }}
              />
              <span className="text-xs sm:text-sm text-gray-700">{option.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">分割线样式</label>
          <div className="grid grid-cols-3 gap-1.5 bg-gray-100 p-1 rounded-lg">
            {LINE_STYLE_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={isTransparent}
                onClick={() => onLineStyleChange(item.id)}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                  lineStyle === item.id && !isTransparent
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                } ${isTransparent ? 'opacity-40 cursor-not-allowed' : ''}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">照片间距</label>
          <div className="grid grid-cols-3 gap-1.5 bg-gray-100 p-1 rounded-lg">
            {GAP_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onGapPresetChange(item.id)}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                  gapPreset === item.id
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
