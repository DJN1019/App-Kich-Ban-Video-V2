import React, { useState, useRef } from 'react';
import { Download, RefreshCw, Maximize2, Upload, Plus, Wand2 } from 'lucide-react';
import { GeneratedImage } from '../types';
import { generateImageFromPrompt, getEffectiveApiKey } from '../services/geminiService';
import ImageLightbox from './ImageLightbox';

interface TabVisualsProps {
  images: GeneratedImage[];
  onUpdateImages: (images: GeneratedImage[]) => void;
  active: boolean;
  apiKey?: string; // Add optional API key prop if available globally or fetch from localStorage
}

const TabVisuals: React.FC<TabVisualsProps> = ({ images, onUpdateImages, active, apiKey }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // --- Upload Handler ---
  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const readers = Array.from(files).map(file => {
      return new Promise<GeneratedImage>((resolve) => {
        const reader = new FileReader();
        reader.onload = (evt) => {
          resolve({
            id: Date.now().toString() + Math.random().toString(),
            url: evt.target?.result as string,
            prompt: "Uploaded Image",
            timestamp: Date.now()
          });
        };
        // Fix: Explicitly cast file to Blob to resolve 'unknown' type error
        reader.readAsDataURL(file as Blob);
      });
    });

    Promise.all(readers).then(newImages => {
      onUpdateImages([...images, ...newImages]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    });
  };

  // --- Generate Handler ---
  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsGenerating(true);

    try {
      // Use local storage key if prop not passed or needed
      const key = getEffectiveApiKey(apiKey || localStorage.getItem('gemini_api_key') || '');
      
      const base64 = await generateImageFromPrompt(key, prompt);
      
      const newImage: GeneratedImage = {
        id: Date.now().toString(),
        url: base64,
        prompt: prompt,
        timestamp: Date.now()
      };
      
      onUpdateImages([...images, newImage]); // Add to top or bottom? currently appending
      setPrompt('');
    } catch (error) {
      console.error(error);
      alert("Failed to generate image. Please check your API Key.");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadImage = async (url: string, index: number) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      // Format: 001.png, 002.png etc.
      const fileName = `${(index + 1).toString().padStart(3, '0')}.jpg`;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("Download failed", e);
    }
  };

  const downloadAll = () => {
    images.forEach((img, idx) => downloadImage(img.url, idx));
  };

  // Lightbox Navigation Handlers
  const handleNextLightbox = () => {
    if (lightboxIndex !== null && lightboxIndex < images.length - 1) {
      setLightboxIndex(lightboxIndex + 1);
    }
  };

  const handlePrevLightbox = () => {
    if (lightboxIndex !== null && lightboxIndex > 0) {
      setLightboxIndex(lightboxIndex - 1);
    }
  };

  const handleUpdateImage = (newImg: GeneratedImage) => {
    if (lightboxIndex === null) return;
    const newImages = [...images];
    newImages[lightboxIndex] = newImg;
    onUpdateImages(newImages);
  };

  return (
    <div className={`w-full max-w-6xl mx-auto p-8 ${active ? 'block' : 'hidden'}`}>
      
      {/* Controls Section */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mb-8">
        <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
           <Wand2 className="w-5 h-5 text-purple-600" />
           Create New Visual
        </h2>
        
        <div className="flex flex-col md:flex-row gap-4 items-start">
            {/* Prompt Input */}
            <div className="flex-1 w-full">
                <div className="relative">
                    <textarea 
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="Describe the background, scene, or environment you want to generate..."
                        className="w-full pl-4 pr-32 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none text-gray-800 text-sm h-24 resize-none"
                    />
                    <button 
                        onClick={handleGenerate}
                        disabled={isGenerating || !prompt.trim()}
                        className="absolute right-2 bottom-2 px-4 py-2 bg-purple-600 text-white rounded-md text-xs font-bold uppercase tracking-wide hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all flex items-center gap-2"
                    >
                        {isGenerating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                        Generate
                    </button>
                </div>
            </div>

            {/* OR Divider */}
            <div className="flex items-center justify-center md:h-24">
                <span className="text-gray-400 font-bold text-xs uppercase">OR</span>
            </div>

            {/* Upload Button */}
            <div className="w-full md:w-auto h-24">
                <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-full md:w-48 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all flex flex-col items-center justify-center gap-2 text-gray-500 hover:text-blue-600"
                >
                    <Upload className="w-6 h-6" />
                    <span className="text-xs font-bold uppercase">Upload Image</span>
                </button>
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    onChange={handleUpload}
                    accept="image/*"
                    multiple
                />
            </div>
        </div>
      </div>

      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Visual Assets Gallery</h2>
        <button 
            onClick={downloadAll}
            disabled={images.length === 0}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 font-medium shadow-sm transition-all disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Download All ({images.length})
          </button>
      </div>

      {images.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/50">
          <p className="text-gray-400 font-medium text-sm">No visuals in gallery.</p>
          <p className="text-gray-400 text-xs mt-1">Generate one above or upload from your computer.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {images.map((img, idx) => (
            <div key={img.id} className="group relative bg-white rounded-lg shadow-sm overflow-hidden border border-gray-100 hover:shadow-lg transition-all">
              <div className="aspect-square w-full overflow-hidden bg-gray-100 relative">
                <img src={img.url} alt={`Scene ${idx + 1}`} className="w-full h-full object-cover" />
                
                {/* Overlay actions */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-[1px]">
                  <button 
                    onClick={() => setLightboxIndex(idx)}
                    className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-full transition-colors"
                    title="Maximize"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => downloadImage(img.url, idx)}
                    className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-full transition-colors"
                    title="Download"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              <div className="p-3 bg-white">
                <p className="text-xs text-gray-500 truncate" title={img.prompt}>
                    {img.prompt.substring(0, 30) || "Uploaded Image"}
                </p>
                <div className="text-[10px] text-gray-400 mt-1">
                    {new Date(img.timestamp).toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Integration */}
      {lightboxIndex !== null && images[lightboxIndex] && (
        <ImageLightbox
            image={images[lightboxIndex]}
            isOpen={true}
            onClose={() => setLightboxIndex(null)}
            onNext={handleNextLightbox}
            onPrev={handlePrevLightbox}
            onUpdateImage={handleUpdateImage}
            apiKey={apiKey || ''}
        />
      )}
    </div>
  );
};

export default TabVisuals;