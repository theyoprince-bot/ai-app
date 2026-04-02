import React from 'react';
import { Download, Maximize2 } from 'lucide-react';
import { motion } from 'motion/react';

interface PhotoshootResult {
  angle: string;
  url: string;
}

interface PhotoshootGalleryProps {
  results: PhotoshootResult[];
}

export const PhotoshootGallery: React.FC<PhotoshootGalleryProps> = ({ results }) => {
  const handleDownload = (url: string, angle: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `vogue-ai-photoshoot-${angle}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-6xl mx-auto py-12">
      {results.map((result, index) => (
        <motion.div
          key={result.angle}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
          className="group relative aspect-[3/4] rounded-3xl overflow-hidden bg-neutral-100 shadow-xl"
        >
          <img
            src={result.url}
            alt={`Photoshoot ${result.angle}`}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            referrerPolicy="no-referrer"
          />
          
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <div className="absolute bottom-0 inset-x-0 p-8 flex items-end justify-between">
              <div>
                <p className="text-white/60 text-xs uppercase tracking-[0.2em] mb-1">Perspective</p>
                <h4 className="text-white text-xl font-medium capitalize">{result.angle} View</h4>
              </div>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => handleDownload(result.url, result.angle)}
                  className="p-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-full text-white hover:bg-white hover:text-black transition-all"
                >
                  <Download size={20} />
                </button>
                <button className="p-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-full text-white hover:bg-white hover:text-black transition-all">
                  <Maximize2 size={20} />
                </button>
              </div>
            </div>
          </div>
          
          <div className="absolute top-6 left-6 px-3 py-1 bg-black/20 backdrop-blur-md border border-white/10 rounded-full">
            <span className="text-white/80 text-[10px] font-medium uppercase tracking-widest">4K Ultra HD</span>
          </div>
        </motion.div>
      ))}
    </div>
  );
};
