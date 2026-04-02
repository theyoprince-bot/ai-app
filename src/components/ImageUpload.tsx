import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, Image as ImageIcon, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface ImageUploadProps {
  onUpload: (file: File, base64: string) => void;
  preview: string | null;
  onClear: () => void;
  disabled?: boolean;
}

export const ImageUpload: React.FC<ImageUploadProps> = ({ onUpload, preview, onClear, disabled }) => {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onUpload(file, reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, [onUpload]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    maxFiles: 1,
    multiple: false,
    disabled: !!disabled
  } as any);

  if (preview) {
    return (
      <div className="relative w-full max-w-md mx-auto aspect-[3/4] rounded-2xl overflow-hidden border border-neutral-200 shadow-sm group">
        <img 
          src={preview} 
          alt="Product Preview" 
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        {!disabled && (
          <button
            onClick={onClear}
            className="absolute top-4 right-4 p-2 bg-white/80 backdrop-blur-sm rounded-full text-neutral-900 hover:bg-white transition-colors shadow-lg"
          >
            <X size={20} />
          </button>
        )}
        <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black/50 to-transparent">
          <p className="text-white text-sm font-medium">Product Image Uploaded</p>
        </div>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={cn(
        "w-full max-w-md mx-auto aspect-[3/4] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-8 transition-all cursor-pointer",
        isDragActive ? "border-neutral-900 bg-neutral-50" : "border-neutral-200 hover:border-neutral-400 bg-white",
        disabled && "opacity-50 cursor-not-allowed"
      )}
    >
      <input {...getInputProps()} />
      <div className="p-4 bg-neutral-100 rounded-full mb-4">
        <Upload className="text-neutral-600" size={32} />
      </div>
      <h3 className="text-lg font-semibold text-neutral-900 mb-2">Upload Product Image</h3>
      <p className="text-sm text-neutral-500 text-center">
        Drag and drop your clothing item here, or click to browse files
      </p>
      <div className="mt-8 flex items-center gap-2 text-xs text-neutral-400 uppercase tracking-widest">
        <ImageIcon size={14} />
        <span>High Resolution Recommended</span>
      </div>
    </div>
  );
};
