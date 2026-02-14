import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, Download, RefreshCw } from 'lucide-react';
import { GeneratedImage, Scene } from '../types';
import { refineGeneratedImage, getEffectiveApiKey } from '../services/geminiService';

interface ImageLightboxProps {
  scene?: Scene; // Optional: Use for Script Board
  image?: GeneratedImage; // Optional: Use for Gallery/Standalone
  isOpen: boolean;
  onClose: () => void;
  onNext: () => void;
  onPrev: () => void;
  onUpdateImage: (newImage: GeneratedImage) => void;
  apiKey: string;
}

const ImageLightbox: React.FC<ImageLightboxProps> = ({ 
  scene, image, isOpen, onClose, onNext, onPrev, onUpdateImage, apiKey 
}) => {
  const [refinePrompt, setRefinePrompt] = useState('');
  const [isRefining, setIsRefining] = useState(false);

  // Determine the active image object
  const activeImage = scene?.generatedImage || image;

  // Add Escape key listener to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onNext, onPrev]);

  if (!isOpen || !activeImage) return null;

  const handleRefine = async () => {
    if (!refinePrompt.trim()) return;
    setIsRefining(true);
    try {
      const key = getEffectiveApiKey(apiKey);
      const newBase64 = await refineGeneratedImage(key, activeImage.url, refinePrompt);
      
      const newImage: GeneratedImage = {
        id: Date.now().toString(),
        url: newBase64,
        prompt: `Refined: ${refinePrompt}`,
        timestamp: Date.now()
      };
      onUpdateImage(newImage);
      setRefinePrompt(''); // Clear prompt on success
    } catch (error) {
      alert("Failed to refine image. Check API Key or try again.");
    } finally {
      setIsRefining(false);
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = activeImage.url;
    // Naming convention: Scene-X.png or Image-Timestamp.png
    const filename = scene ? `Scene-${scene.number}.png` : `Image-${activeImage.timestamp}.png`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const content = (
    <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-sm flex items-center justify-center">
      
      {/* Fixed Close Button (X) - Top Right Fixed */}
      <button 
        onClick={onClose}
        className="fixed top-6 right-8 z-[200] p-3 bg-white/10 hover:bg-red-500/80 text-white rounded-full transition-all backdrop-blur-md border border-white/20 shadow-2xl group cursor-pointer"
        title="Close"
      >
        <X className="w-8 h-8 group-hover:scale-110 transition-transform" />
      </button>

      {/* Navigation */}
      <button 
        onClick={onPrev}
        className="absolute left-4 top-1/2 -translate-y-1/2 p-4 text-white/30 hover:text-white transition-colors z-[105] hover:bg-white/5 rounded-full"
      >
        <ChevronLeft className="w-12 h-12" />
      </button>
      <button 
        onClick={onNext}
        className="absolute right-4 top-1/2 -translate-y-1/2 p-4 text-white/30 hover:text-white transition-colors z-[105] hover:bg-white/5 rounded-full"
      >
        <ChevronRight className="w-12 h-12" />
      </button>

      <div className="flex w-full h-full max-w-[1800px] p-6 gap-8 items-center justify-center">
        
        {/* Left: Image Area */}
        <div className="flex-1 flex flex-col items-center justify-center relative h-full">
          <div className="relative w-full h-full flex items-center justify-center">
            {isRefining && (
               <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-lg backdrop-blur-sm">
                 <div className="flex flex-col items-center gap-4">
                   <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
                   <span className="text-white font-medium">Refining image...</span>
                 </div>
               </div>
            )}
            <img 
              src={activeImage.url} 
              alt={scene ? `Scene ${scene.number}` : 'Gallery Image'} 
              className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl border border-white/10" 
            />
          </div>
        </div>

        {/* Right: Controls & Info */}
        <div className="w-[350px] md:w-[400px] flex flex-col justify-center h-full max-h-[90vh]">
          <div className="bg-gray-900/90 border border-gray-700 rounded-xl p-6 text-white overflow-y-auto elegant-scroll h-full shadow-2xl">
            
            <div className="mb-6 pb-6 border-b border-gray-700">
              <div className="flex justify-between items-center mb-2">
                <span className="text-blue-400 font-bold uppercase text-xs tracking-wider">
                  {scene ? `Scene #${scene.number}` : 'Gallery Asset'}
                </span>
                <span className="text-gray-500 text-xs">
                  {new Date(activeImage.timestamp).toLocaleTimeString()}
                </span>
              </div>
              
              {/* Only show script content if scene exists */}
              {scene && (
                <>
                  <h3 className="font-medium text-lg text-gray-200 mb-4">Script Content</h3>
                  <p className="text-gray-300 text-sm leading-relaxed italic">
                    "{scene.script || "No script content provided."}"
                  </p>
                </>
              )}
            </div>

            <div className="mb-6">
               <h3 className="font-medium text-sm text-gray-300 mb-2">
                 {scene ? "Generation Prompt" : "Image Prompt"}
               </h3>
               <div className="text-xs text-gray-400 bg-black/40 p-3 rounded-lg border border-gray-800 max-h-32 overflow-y-auto">
                 {activeImage.prompt || "No prompt available"}
               </div>
            </div>

            <div className="space-y-4 mt-auto">
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Refine this image</label>
                <textarea 
                  value={refinePrompt}
                  onChange={(e) => setRefinePrompt(e.target.value)}
                  placeholder="Describe changes (e.g., 'Make the lighting darker', 'Add rain')..."
                  className="w-full bg-black/50 border border-gray-600 rounded-lg p-3 text-sm text-white focus:border-blue-500 outline-none resize-none h-24 mb-2 focus:ring-1 focus:ring-blue-500"
                />
                <button 
                  onClick={handleRefine}
                  disabled={isRefining || !refinePrompt.trim()}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefining ? 'animate-spin' : ''}`} />
                  {isRefining ? 'Refining...' : 'Regenerate / Fix'}
                </button>
              </div>

              <button 
                onClick={handleDownload}
                className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 border border-gray-600 hover:border-gray-500"
              >
                <Download className="w-4 h-4" />
                Download Full Size
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};

export default ImageLightbox;