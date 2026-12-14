import React from 'react';
import { FileRejection, useDropzone } from 'react-dropzone';
import { Upload, ExternalLink } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface PhotoUploaderProps {
  onUpload: (files: File[]) => void;
}

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({ onUpload }) => {
  const handleDropRejected = (rejections: FileRejection[]) => {
    const first = rejections[0];
    if (!first) return;
    const errCode = first.errors[0]?.code;
    if (errCode === 'file-too-large') {
      toast.error('照片大小超过 8MB 限制，请压缩后再上传');
      return;
    }
    if (errCode === 'file-invalid-type') {
      toast.error('不支持的图片格式，请上传 JPG、PNG、WebP、BMP 或 TIFF');
      return;
    }
    toast.error('无法读取该文件，请重试');
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'image/jpeg': ['.jpeg', '.jpg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'image/bmp': ['.bmp'],
      'image/tiff': ['.tiff', '.tif'],
    },
    multiple: false,
    maxSize: MAX_FILE_SIZE_BYTES,
    onDropAccepted: onUpload,
    onDropRejected: handleDropRejected,
  });

  return (
    <div className="w-full space-y-3">
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-6 sm:p-8 text-center cursor-pointer transition-colors
          ${
            isDragActive
              ? 'border-blue-500 bg-blue-50'
              : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50/50'
          }`}
      >
        <input {...getInputProps()} />
        <Upload className="w-10 h-10 mx-auto mb-3 text-gray-400" />
        {isDragActive ? (
          <p className="text-base font-medium text-blue-500">松开即可上传照片...</p>
        ) : (
          <div>
            <p className="text-base font-medium text-gray-700">拖放照片到这里，或点击选择照片</p>
            <p className="text-xs sm:text-sm text-gray-400 mt-1.5">
              支持 JPG、PNG、WebP、BMP、TIFF 格式，最大 8MB；全部在浏览器本地处理
            </p>
          </div>
        )}
      </div>
      <div className="flex items-center justify-center text-xs sm:text-sm">
        <a
          href="https://www.remove.bg/zh"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center text-blue-500 hover:text-blue-700 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 mr-1" />
          复杂背景可先去 Remove.bg 抠图后再上传
        </a>
      </div>
    </div>
  );
};
