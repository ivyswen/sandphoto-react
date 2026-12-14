import React from 'react';
import { Palette, Wand2 } from 'lucide-react';
import { BackgroundOption, MattingConfig } from '../types/PhotoType';

interface BackgroundSelectorProps {
  options: BackgroundOption[];
  value: BackgroundOption;
  hasTransparentBackground: boolean;
  matting: MattingConfig;
  onSelectOption: (option: BackgroundOption) => void;
  onMattingChange: (next: MattingConfig) => void;
  disabled?: boolean;
}

export const BackgroundSelector: React.FC<BackgroundSelectorProps> = ({
  options,
  value,
  hasTransparentBackground,
  matting,
  onSelectOption,
  onMattingChange,
  disabled = false,
}) => {
  const canChangeBackground = hasTransparentBackground || matting.enabled;

  return (
    <div className="space-y-3 border border-gray-200 rounded-lg p-4 bg-gray-50/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-blue-500" />
          <span className="text-sm font-medium text-gray-800">证件照底色设置</span>
          {hasTransparentBackground && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">
              透明 PNG
            </span>
          )}
        </div>

        {!hasTransparentBackground && (
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={matting.enabled}
              disabled={disabled}
              onChange={(e) =>
                onMattingChange({
                  ...matting,
                  enabled: e.target.checked,
                })
              }
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-xs font-medium text-gray-700 flex items-center gap-1">
              <Wand2 className="w-3.5 h-3.5 text-blue-500" />
              纯色背景自动换底
            </span>
          </label>
        )}
      </div>

      {!hasTransparentBackground && matting.enabled && (
        <div className="flex items-center gap-3 bg-white px-3 py-2 rounded-md border border-gray-200">
          <span className="text-xs text-gray-600 shrink-0">抠图容差: {matting.tolerance}</span>
          <input
            type="range"
            min={10}
            max={80}
            step={1}
            value={matting.tolerance}
            disabled={disabled}
            onChange={(e) => {
              const tol = Number(e.target.value);
              onMattingChange({
                ...matting,
                tolerance: tol,
                feather: Math.round(tol * 0.35),
              });
            }}
            className="w-full accent-blue-500"
          />
        </div>
      )}

      {canChangeBackground ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelectOption(option)}
                disabled={disabled}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  value.id === option.id
                    ? 'border-blue-500 bg-white ring-2 ring-blue-200'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="flex items-center space-x-2.5">
                  <div
                    className="w-5 h-5 rounded-full border border-gray-300 shrink-0"
                    style={{ backgroundColor: option.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900 truncate">{option.name}</div>
                    <div className="text-[11px] text-gray-500 truncate">{option.description}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
              <span>自定义背景颜色:</span>
              <input
                type="color"
                value={value.color}
                disabled={disabled}
                onChange={(e) =>
                  onSelectOption({
                    id: 'custom',
                    name: '自定义颜色',
                    color: e.target.value.toUpperCase(),
                    description: e.target.value.toUpperCase(),
                  })
                }
                className="w-7 h-7 p-0.5 rounded border border-gray-300 bg-white cursor-pointer"
              />
              <span className="font-mono text-gray-700">{value.color}</span>
            </label>
            <span className="text-[11px] text-gray-400">仅替换单张照片底色，相纸保持纯白</span>
          </div>
        </div>
      ) : (
        <p className="text-xs text-gray-500">
          当前照片为非透明图。若原图为纯色背景，可勾选上方「纯色背景自动换底」，或上传透明 PNG。
        </p>
      )}
    </div>
  );
};
