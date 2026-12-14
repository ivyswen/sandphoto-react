import { Toaster } from 'react-hot-toast';
import { BackgroundSelector } from './components/BackgroundSelector';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ImageCropper } from './components/ImageCropper';
import { LayoutResultPanel } from './components/LayoutResultPanel';
import { LineColorSelector } from './components/LineColorSelector';
import { PhotoUploader } from './components/PhotoUploader';
import { SizeSelector } from './components/SizeSelector';
import { usePhotoLayout } from './hooks/usePhotoLayout';

function App() {
  const {
    photoTypes,
    containerTypes,
    backgroundOptions,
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
  } = usePhotoLayout();

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 2200,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            iconTheme: {
              primary: '#4ade80',
              secondary: '#fff',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />

      <Header />

      <main className="flex-grow py-8">
        <div className="max-w-5xl mx-auto px-4">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 sm:p-6 space-y-6">
            <div className="grid md:grid-cols-2 gap-4">
              <SizeSelector
                label="选择证件照尺寸"
                options={photoTypes}
                selectedItem={selectedPhotoType}
                onSelect={handlePhotoTypeChange}
                onCustomSize={handleCustomPhotoType}
              />
              <SizeSelector
                label="选择打印相纸尺寸"
                options={containerTypes}
                selectedItem={selectedContainerType}
                onSelect={handleContainerTypeChange}
                onCustomSize={handleCustomContainerType}
              />
            </div>

            <LineColorSelector
              color={lineColor}
              lineStyle={lineStyle}
              gapPreset={gapPreset}
              onColorChange={handleLineColorChange}
              onLineStyleChange={handleLineStyleChange}
              onGapPresetChange={handleGapPresetChange}
            />

            <PhotoUploader onUpload={handleImageUpload} />

            {originalImageUrl && (
              <BackgroundSelector
                options={backgroundOptions}
                value={selectedBackground}
                hasTransparentBackground={hasTransparentBackground}
                matting={matting}
                onSelectOption={handleBackgroundChange}
                onMattingChange={handleMattingChange}
                disabled={isProcessing}
              />
            )}

            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
                {error}
              </div>
            )}

            <LayoutResultPanel
              previewUrl={previewUrl}
              processedImageUrl={processedImageUrl}
              layoutSpec={layoutSpec}
              selectedPhotoType={selectedPhotoType}
              exportFormat={exportFormat}
              isProcessing={isProcessing}
              onOpenCropper={() => setShowCropper(true)}
              onExportFormatChange={handleExportFormatChange}
              onPrint={handlePrint}
              onDownload={handleDownload}
            />
          </div>
        </div>
      </main>

      <Footer />

      {showCropper && originalImageUrl && (
        <ImageCropper
          imageUrl={originalImageUrl}
          aspectRatio={selectedPhotoType.widthCm / selectedPhotoType.heightCm}
          initialRotation={rotation}
          onCropComplete={handleCropComplete}
          onCancel={() => setShowCropper(false)}
        />
      )}
    </div>
  );
}

export default App;
