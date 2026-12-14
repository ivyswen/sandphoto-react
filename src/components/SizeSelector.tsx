import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Ruler, Search } from 'lucide-react';
import { ContainerType, PhotoType } from '../types/PhotoType';

type SizeOption = PhotoType | ContainerType;

interface SizeSelectorProps {
  label: string;
  options: SizeOption[];
  selectedItem: SizeOption;
  onSelect: (id: string) => void;
  onCustomSize: (widthCm: number, heightCm: number) => void;
}

function hasCategory(item: SizeOption): item is PhotoType & { category: string } {
  return 'category' in item && typeof item.category === 'string' && item.category.length > 0;
}

export const SizeSelector: React.FC<SizeSelectorProps> = ({
  label,
  options,
  selectedItem,
  onSelect,
  onCustomSize,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const [customWidth, setCustomWidth] = useState(String(selectedItem.widthCm));
  const [customHeight, setCustomHeight] = useState(String(selectedItem.heightCm));
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCustomWidth(String(selectedItem.widthCm));
    setCustomHeight(String(selectedItem.heightCm));
  }, [selectedItem.widthCm, selectedItem.heightCm]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const filteredGroups = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const matched = normalized
      ? options.filter((item) => {
          const dim = `${item.widthCm}x${item.heightCm} ${item.widthCm}×${item.heightCm}`;
          const cat = hasCategory(item) ? item.category : '';
          return (
            item.name.toLowerCase().includes(normalized) ||
            dim.toLowerCase().includes(normalized) ||
            cat.toLowerCase().includes(normalized)
          );
        })
      : options;

    const groups = new Map<string, SizeOption[]>();
    for (const item of matched) {
      const groupName = hasCategory(item) ? item.category : '全部规格';
      const list = groups.get(groupName);
      if (list) {
        list.push(item);
      } else {
        groups.set(groupName, [item]);
      }
    }
    return Array.from(groups.entries());
  }, [options, query]);

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(customWidth);
    const h = Number(customHeight);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 0.5 || h < 0.5 || w > 100 || h > 100) {
      return;
    }
    onCustomSize(Math.round(w * 100) / 100, Math.round(h * 100) / 100);
    setShowCustom(false);
    setIsOpen(false);
  };

  return (
    <div className="w-full relative" ref={containerRef}>
      <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between px-3 py-2.5 bg-white border border-gray-300 rounded-lg shadow-sm text-left text-sm hover:border-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
      >
        <span className="truncate font-medium text-gray-900">
          {selectedItem.name}{' '}
          <span className="text-gray-500 font-normal">
            ({selectedItem.widthCm}×{selectedItem.heightCm} cm)
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 shrink-0 ml-2 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute z-30 mt-1.5 w-full bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden">
          <div className="p-2 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索规格（如 签证、2寸、A4）..."
                className="w-full pl-8 pr-2 py-1.5 text-sm bg-white border border-gray-200 rounded-md focus:outline-none focus:border-blue-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowCustom((prev) => !prev)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border flex items-center gap-1 shrink-0 transition-colors ${
                showCustom
                  ? 'bg-blue-50 border-blue-400 text-blue-600'
                  : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              自定义
            </button>
          </div>

          {showCustom && (
            <form
              onSubmit={handleApplyCustom}
              className="p-3 border-b border-gray-100 bg-blue-50/50 space-y-2"
            >
              <div className="text-xs font-medium text-gray-700">输入自定义物理尺寸（厘米）</div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="100"
                  value={customWidth}
                  onChange={(e) => setCustomWidth(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm bg-white border border-gray-300 rounded-md"
                  placeholder="宽 cm"
                  aria-label="自定义宽度(厘米)"
                />
                <span className="text-gray-400 text-xs">×</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="100"
                  value={customHeight}
                  onChange={(e) => setCustomHeight(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm bg-white border border-gray-300 rounded-md"
                  placeholder="高 cm"
                  aria-label="自定义高度(厘米)"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-md shrink-0"
                >
                  应用
                </button>
              </div>
            </form>
          )}

          <div className="max-h-64 overflow-y-auto py-1">
            {filteredGroups.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-gray-400">未找到匹配的尺寸规格</div>
            ) : (
              filteredGroups.map(([groupName, items]) => (
                <div key={groupName}>
                  {filteredGroups.length > 1 || groupName !== '全部规格' ? (
                    <div className="px-3 py-1 text-xs font-semibold text-gray-400 bg-gray-50/80 sticky top-0">
                      {groupName}
                    </div>
                  ) : null}
                  {items.map((item) => {
                    const isSelected = item.id === selectedItem.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelect(item.id);
                          setIsOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between transition-colors ${
                          isSelected
                            ? 'bg-blue-50 text-blue-700 font-medium'
                            : 'text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span className="truncate">{item.name}</span>
                        <span className="flex items-center gap-2 shrink-0 ml-2">
                          <span className="text-xs text-gray-400">
                            {item.widthCm}×{item.heightCm}cm
                          </span>
                          {isSelected && <Check className="w-4 h-4 text-blue-600" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
