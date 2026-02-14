import React, { useState, useRef } from 'react';
import { Plus, Image as ImageIcon, Download, Maximize2, RefreshCw, ChevronDown, Upload, Check, Trash2, X, FileSpreadsheet, GripVertical, Library, Palette, Sparkles, Square } from 'lucide-react';
import { Scene, Character, GeneratedImage } from '../types';
import { generateSceneImage, getEffectiveApiKey, suggestScriptFromIdea } from '../services/geminiService';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import ImageLightbox from './ImageLightbox';
import GalleryPickerModal from './GalleryPickerModal';

interface TabScriptProps {
  scenes: Scene[];
  characters: Character[];
  galleryImages: GeneratedImage[];
  aspectRatio: string;
  onUpdateScenes: (scenes: Scene[]) => void;
  onUpdateAspectRatio: (ratio: string) => void;
  active: boolean;
  apiKey: string;
}

const TabScript: React.FC<TabScriptProps> = ({ 
  scenes, characters, galleryImages, aspectRatio,
  onUpdateScenes, onUpdateAspectRatio, active, apiKey 
}) => {
  const [lightboxSceneId, setLightboxSceneId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rowFileInputRef = useRef<HTMLInputElement>(null);
  const [isBatchGenerating, setIsBatchGenerating] = useState(false);
  const shouldStopRef = useRef(false); // Ref to control stopping the loop
  
  // Script Suggestion State
  const [ideaInput, setIdeaInput] = useState('');
  const [isSuggesting, setIsSuggesting] = useState(false);
  
  // Gallery Modal State
  const [galleryPickerState, setGalleryPickerState] = useState<{isOpen: boolean, sceneId: string | null, slotIndex: number | null}>({
    isOpen: false,
    sceneId: null,
    slotIndex: null
  });

  // Drag and Drop State
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  
  // Track which scene AND which slot (0 or 1) is being uploaded
  const [activeUploadContext, setActiveUploadContext] = useState<{sceneId: string, slotIndex: number} | null>(null);

  // Helper: Get default character ID
  const defaultCharId = characters.find(c => c.isDefault)?.id;

  // --- Drag and Drop Handlers ---
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) return;
    
    const newScenes = [...scenes];
    const [movedScene] = newScenes.splice(draggedIndex, 1);
    newScenes.splice(dropIndex, 0, movedScene);

    // AUTO-RENUMBERING LOGIC:
    const reorderedScenes = newScenes.map((scene, index) => ({
      ...scene,
      number: index + 1,
      stt: (index + 1).toString()
    }));

    onUpdateScenes(reorderedScenes);
    setDraggedIndex(null);
  };

  // --- Excel Handling ---
  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
      
      const newScenes: Scene[] = [];
      let currentCount = scenes.length;

      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        if (!row || row.length === 0) continue;

        const nextNumber = currentCount + i + 1;
        
        const colB = row[1] ? String(row[1]) : ''; // Script
        const colC = row[2] ? String(row[2]) : ''; // Visual Description
        const colD = row[3] ? String(row[3]) : ''; // Style Prompt (New Column)

        let initialSelectedChars: string[] = [];

        newScenes.push({
          id: `imported-${Date.now()}-${i}`,
          number: nextNumber,
          stt: nextNumber.toString(),
          script: colB,
          visualDescription: colC,
          stylePrompt: colD, // Import style prompt
          referenceImages: [],
          selectedCharacterIds: initialSelectedChars,
          generatedImage: null,
          isGenerating: false
        });
      }

      onUpdateScenes([...scenes, ...newScenes]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsBinaryString(file);
  };

  const handleSuggestScript = async () => {
    if (!ideaInput.trim()) return;
    setIsSuggesting(true);
    try {
      const key = getEffectiveApiKey(apiKey);
      const suggestions = await suggestScriptFromIdea(key, ideaInput);
      
      if (suggestions && suggestions.length > 0) {
        let currentCount = scenes.length;
        const newScenes: Scene[] = suggestions.map((item, i) => ({
          id: `suggested-${Date.now()}-${i}`,
          number: currentCount + i + 1,
          stt: (currentCount + i + 1).toString(),
          script: item.script,
          visualDescription: item.visual,
          stylePrompt: '', 
          referenceImages: [],
          selectedCharacterIds: [],
          generatedImage: null,
          isGenerating: false
        }));
        onUpdateScenes([...scenes, ...newScenes]);
        setIdeaInput(''); // Clear input
      }
    } catch (error) {
      console.error(error);
      alert("Failed to generate script. Please check your API Key.");
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleAddScene = () => {
    const newNumber = scenes.length + 1;
    const newScene: Scene = {
      id: Date.now().toString(),
      number: newNumber,
      stt: newNumber.toString(),
      script: '',
      visualDescription: '',
      stylePrompt: '',
      referenceImages: [],
      selectedCharacterIds: [],
      generatedImage: null,
      isGenerating: false
    };
    onUpdateScenes([...scenes, newScene]);
  };

  const updateScene = (id: string, updates: Partial<Scene>) => {
    const newScenes = scenes.map(s => s.id === id ? { ...s, ...updates } : s);
    onUpdateScenes(newScenes);
  };

  const removeScene = (id: string) => {
    const remainingScenes = scenes.filter(s => s.id !== id);
    const reorderedScenes = remainingScenes.map((scene, index) => ({
      ...scene,
      number: index + 1,
      stt: (index + 1).toString()
    }));
    onUpdateScenes(reorderedScenes);
  };

  const toggleCharacterSelection = (sceneId: string, charId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;
    let newSelection = [...(scene.selectedCharacterIds || [])];
    if (newSelection.includes(charId)) {
      newSelection = newSelection.filter(id => id !== charId);
    } else {
      newSelection.push(charId);
    }
    updateScene(sceneId, { selectedCharacterIds: newSelection });
  };

  // --- Reference Image Handling ---
  const triggerRowUpload = (id: string, slotIndex: number) => {
    setActiveUploadContext({ sceneId: id, slotIndex });
    rowFileInputRef.current?.click();
  };

  const openGalleryPicker = (id: string, slotIndex: number) => {
    setGalleryPickerState({
      isOpen: true,
      sceneId: id,
      slotIndex: slotIndex
    });
  };

  const handleGallerySelection = (imageUrl: string) => {
    const { sceneId, slotIndex } = galleryPickerState;
    if (!sceneId || slotIndex === null) return;
    
    const scene = scenes.find(s => s.id === sceneId);
    if (scene) {
      const newRefImages = [...scene.referenceImages];
      newRefImages[slotIndex] = imageUrl;
      updateScene(sceneId, { referenceImages: newRefImages });
    }
    setGalleryPickerState({ isOpen: false, sceneId: null, slotIndex: null });
  };

  const handleRowImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeUploadContext) return;

    const { sceneId, slotIndex } = activeUploadContext;
    const scene = scenes.find(s => s.id === sceneId);

    if (scene) {
      const reader = new FileReader();
      reader.onload = (event) => {
         const newRefImages = [...scene.referenceImages];
         newRefImages[slotIndex] = event.target?.result as string;
         updateScene(sceneId, { referenceImages: newRefImages });
         if (rowFileInputRef.current) rowFileInputRef.current.value = '';
         setActiveUploadContext(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeRowImage = (id: string, index: number) => {
    const scene = scenes.find(s => s.id === id);
    if (scene) {
      const newRefImages = [...scene.referenceImages];
      newRefImages.splice(index, 1);
      updateScene(id, { referenceImages: newRefImages });
    }
  };

  // --- Generation Logic ---

  // NOTE: This function is now mostly for single button click. Batch logic calls service directly.
  const generateImageForScene = async (sceneId: string) => {
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;

    updateScene(sceneId, { isGenerating: true });

    try {
      const key = getEffectiveApiKey(apiKey);
      
      // Construct Prompt
      let finalPrompt = "";
      if (scene.stylePrompt) finalPrompt += `Art Style & Atmosphere: ${scene.stylePrompt}. `;
      finalPrompt += `Scene Description: ${scene.visualDescription}. `;

      // Style Consistency: Find previous image in same group
      let styleRefImage: string | undefined = undefined;
      if (scene.stylePrompt) {
         // Look for the first scene that has the same stylePrompt, has a generated image, and comes before this one (or just existing)
         // To ensure consistency, we prefer the earliest generated image in the same group (Anchor image)
         const styleAnchor = scenes.find(s => 
            s.id !== scene.id && 
            s.stylePrompt === scene.stylePrompt && 
            s.generatedImage
         );
         if (styleAnchor && styleAnchor.generatedImage) {
            styleRefImage = styleAnchor.generatedImage.url;
            finalPrompt += " [Maintain consistent style with the provided style reference image].";
         }
      }

      // Character Handling
      let charImages: string[] = [];
      const selectedChars = characters.filter(c => scene.selectedCharacterIds?.includes(c.id));
      
      if (selectedChars.length > 0) {
        finalPrompt += ` \nIMPORTANT: The image MUST contain the following characters: ${selectedChars.map(c => c.name).join(', ')}. `;
        selectedChars.forEach(c => {
          finalPrompt += ` [Character "${c.name}": ${c.description}]. `;
          charImages.push(...c.images);
        });
        finalPrompt += " Ensure all selected characters are present and interacting with the scene as described.";
      } else {
        finalPrompt += " \nIMPORTANT: NO CHARACTERS. NO HUMANS. NO PEOPLE. This is a background/scenery shot only. Focus purely on the environment.";
      }

      const base64Image = await generateSceneImage(
        key, 
        finalPrompt, 
        charImages, 
        scene.referenceImages,
        aspectRatio,
        styleRefImage // Pass the discovered style reference
      );
      
      const newImage: GeneratedImage = {
        id: Date.now().toString(),
        url: base64Image,
        prompt: finalPrompt,
        timestamp: Date.now()
      };

      updateScene(sceneId, { generatedImage: newImage, isGenerating: false });

    } catch (error) {
      console.error(error);
      alert(`Error generating image for Scene ${scene.stt}. Please check API Key.`);
      updateScene(sceneId, { isGenerating: false });
    }
  };

  const handleGenerateAll = async () => {
    // If already generating, acts as STOP button
    if (isBatchGenerating) {
      shouldStopRef.current = true;
      return;
    }

    // Start Generation
    setIsBatchGenerating(true);
    shouldStopRef.current = false;
    
    const key = getEffectiveApiKey(apiKey);

    // Create a working copy of scenes to track generation across the loop without relying on frequent state updates
    // However, since we want the UI to update one by one, we will iterate and update state at each step.
    const scenesToProcess = [...scenes];

    for (let i = 0; i < scenesToProcess.length; i++) {
      // Check STOP signal at start of iteration
      if (shouldStopRef.current) {
        break;
      }

      const scene = scenesToProcess[i];
      
      // Skip if already generated or empty description
      if (scene.generatedImage || !scene.visualDescription.trim()) continue;

      // Mark as generating in UI
      // FIX: Do not use functional update (prev => ...). onUpdateScenes expects Scene[].
      // We use scenesToProcess to create a new state representation.
      scenesToProcess[i] = { ...scene, isGenerating: true };
      onUpdateScenes([...scenesToProcess]);

      try {
        // --- Re-evaluate context logic inside the loop to get latest "Anchor" ---
        // We look at scenesToProcess which contains the results of previous iterations in this batch.

        let finalPrompt = "";
        if (scene.stylePrompt) finalPrompt += `Art Style & Atmosphere: ${scene.stylePrompt}. `;
        finalPrompt += `Scene Description: ${scene.visualDescription}. `;

        let styleRefImage: string | undefined = undefined;
        if (scene.stylePrompt) {
            // Check in our local tracking array for an anchor
            const styleAnchor = scenesToProcess.find(s => 
                s.id !== scene.id && 
                s.stylePrompt === scene.stylePrompt && 
                s.generatedImage
            );
            if (styleAnchor && styleAnchor.generatedImage) {
                styleRefImage = styleAnchor.generatedImage.url;
                finalPrompt += " [Maintain consistent style with the provided style reference image].";
            }
        }

        // Chars
        let charImages: string[] = [];
        const selectedChars = characters.filter(c => scene.selectedCharacterIds?.includes(c.id));
        if (selectedChars.length > 0) {
            finalPrompt += ` \nIMPORTANT: The image MUST contain the following characters: ${selectedChars.map(c => c.name).join(', ')}. `;
            selectedChars.forEach(c => {
                finalPrompt += ` [Character "${c.name}": ${c.description}]. `;
                charImages.push(...c.images);
            });
        } else {
            finalPrompt += " \nIMPORTANT: NO CHARACTERS. NO HUMANS. NO PEOPLE. This is a background/scenery shot only.";
        }

        // Check STOP signal before API call to save resources
        if (shouldStopRef.current) {
           scenesToProcess[i] = { ...scene, isGenerating: false };
           onUpdateScenes([...scenesToProcess]);
           break;
        }

        // Call API
        const base64Image = await generateSceneImage(
            key,
            finalPrompt,
            charImages,
            scene.referenceImages,
            aspectRatio,
            styleRefImage
        );

        const newImage: GeneratedImage = {
            id: Date.now().toString(),
            url: base64Image,
            prompt: finalPrompt,
            timestamp: Date.now()
        };

        // Update Local Array for next iterations context
        scenesToProcess[i] = { ...scene, generatedImage: newImage, isGenerating: false };

        // Update React State via Prop - Pass full array
        onUpdateScenes([...scenesToProcess]);

      } catch (error) {
        console.error(`Batch gen error on scene ${scene.stt}`, error);
        // Reset generating state on error
        scenesToProcess[i] = { ...scene, isGenerating: false };
        onUpdateScenes([...scenesToProcess]);
        // Continue to next scene even if one fails
      }
    }
    
    setIsBatchGenerating(false);
    shouldStopRef.current = false;
  };

  const handleDownloadAll = async () => {
    const zip = new JSZip();
    const folder = zip.folder("scenes");
    let count = 0;
    scenes.forEach(scene => {
      if (scene.generatedImage) {
        const data = scene.generatedImage.url.split(',')[1];
        const safeName = scene.stt.replace(/[<>:"/\\|?*]/g, '_').trim() || `scene_${scene.number}`;
        folder?.file(`${safeName}.png`, data, { base64: true });
        count++;
      }
    });

    if (count === 0) {
      alert("No images to download.");
      return;
    }

    const content = await zip.generateAsync({ type: "blob" });
    const link = document.createElement("a");
    link.href = window.URL.createObjectURL(content);
    link.download = "scene-images.zip";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- Export Excel Logic ---
  const handleExportExcel = async () => {
    if (scenes.length === 0) {
      alert("No data to export.");
      return;
    }
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Script Board');

      worksheet.columns = [
        { header: 'STT', key: 'stt', width: 10 },
        { header: 'Nội dung hiển thị', key: 'script', width: 45 },
        { header: 'Mô tả', key: 'visual', width: 45 },
        { header: 'Style Prompt', key: 'style', width: 30 },
        { header: 'Nhân Vật', key: 'chars', width: 25 },
        { header: 'Hình ảnh Visual Board', key: 'img', width: 35 } 
      ];

      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF2563EB' } 
      };
      headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
      headerRow.height = 30;

      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const selectedChars = characters.filter(c => scene.selectedCharacterIds?.includes(c.id));
        const charNames = selectedChars.map(c => c.name).join(', ');

        const row = worksheet.addRow({
          stt: scene.stt,
          script: scene.script,
          visual: scene.visualDescription,
          style: scene.stylePrompt,
          chars: charNames,
          img: '' 
        });

        row.alignment = { vertical: 'middle', wrapText: true };
        row.eachCell((cell) => {
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFEEEEEE' } },
            bottom: { style: 'thin', color: { argb: 'FFEEEEEE' } }
          };
        });
        row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

        if (scene.generatedImage) {
          row.height = 100;
          const base64Data = scene.generatedImage.url.split(',')[1];
          if (base64Data) {
            const imageId = workbook.addImage({
              base64: base64Data,
              extension: 'png',
            });
            worksheet.addImage(imageId, {
              tl: { col: 5, row: row.number - 1 }, 
              ext: { width: 200, height: 130 },
              editAs: 'oneCell' 
            });
          }
        } else {
          row.height = 40;
        }
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Project_Export_${Date.now()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Export failed", error);
      alert("Export failed. Please check console for details.");
    }
  };

  const currentLightboxSceneIndex = scenes.findIndex(s => s.id === lightboxSceneId);
  const handleNextLightbox = () => {
    if (currentLightboxSceneIndex < scenes.length - 1) setLightboxSceneId(scenes[currentLightboxSceneIndex + 1].id);
  };
  const handlePrevLightbox = () => {
    if (currentLightboxSceneIndex > 0) setLightboxSceneId(scenes[currentLightboxSceneIndex - 1].id);
  };

  if (!active) return null;

  return (
    <div className="w-full max-w-[1920px] mx-auto px-6 py-8">
      
      {/* AI Script Generator Section */}
      <div className="bg-gradient-to-r from-indigo-50 to-blue-50 p-6 rounded-xl shadow-sm border border-blue-100 mb-6 relative overflow-hidden">
         <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
            <Sparkles className="w-24 h-24 text-blue-600" />
         </div>
         <h3 className="text-lg font-bold text-blue-900 flex items-center gap-2 mb-3">
            <Sparkles className="w-5 h-5 text-blue-600" />
            AI Script Generator (Gợi ý kịch bản)
         </h3>
         <div className="flex gap-4 items-start">
            <textarea
               value={ideaInput}
               onChange={(e) => setIdeaInput(e.target.value)}
               placeholder="Nhập ý tưởng video của bạn (Ví dụ: Video quảng cáo nước hoa nam, phong cách lịch lãm, bối cảnh quán bar sang trọng...)"
               className="flex-1 px-4 py-3 bg-white border border-blue-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm h-20 resize-none shadow-sm text-gray-900 placeholder:text-gray-400"
            />
            <button
               onClick={handleSuggestScript}
               disabled={isSuggesting || !ideaInput.trim()}
               className="h-20 px-8 bg-blue-600 text-white font-bold rounded-lg shadow-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-all flex flex-col items-center justify-center gap-1 min-w-[140px]"
            >
               {isSuggesting ? (
                 <>
                   <RefreshCw className="w-5 h-5 animate-spin" />
                   <span className="text-xs">Đang viết...</span>
                 </>
               ) : (
                 <>
                   <Sparkles className="w-5 h-5" />
                   <span>Tạo kịch bản</span>
                 </>
               )}
            </button>
         </div>
      </div>

      {/* Top Controls: Compact Header */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-wrap items-center justify-between gap-4">
        
        <div className="flex items-center gap-6">
            <h2 className="text-2xl font-bold text-gray-800 uppercase tracking-wide">Script & Scene Board</h2>
            
            {/* Aspect Ratio Selector */}
            <div className="flex items-center gap-2 border-l pl-6 border-gray-200">
                <label className="text-xs font-bold text-gray-500 uppercase whitespace-nowrap">
                    Khung hình:
                </label>
                <div className="relative w-40">
                    <select 
                        value={aspectRatio}
                        onChange={(e) => onUpdateAspectRatio(e.target.value)}
                        className="w-full appearance-none px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-gray-800 text-sm font-medium cursor-pointer"
                    >
                        <option value="16:9">16:9 (Landscape)</option>
                        <option value="4:3">4:3 (Standard)</option>
                        <option value="1:1">1:1 (Square)</option>
                        <option value="3:4">3:4 (Portrait)</option>
                        <option value="9:16">9:16 (Story/Reel)</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none w-4 h-4" />
                </div>
            </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-3">
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-gray-600 hover:bg-gray-100 font-medium transition-all text-sm border border-transparent hover:border-gray-200"
            >
              <Upload className="w-4 h-4" />
              Upload Excel
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".xlsx, .xls"
              onChange={handleExcelUpload} 
            />

           <button 
            onClick={handleExportExcel}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-emerald-600 hover:bg-emerald-50 font-medium transition-all text-sm border border-emerald-100"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
          
          <div className="w-px h-8 bg-gray-200 mx-1"></div>
          
          <button 
            onClick={handleAddScene}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 font-medium shadow-sm transition-all text-sm"
          >
            <Plus className="w-4 h-4" />
            Thêm hàng
          </button>
          <button 
            onClick={handleGenerateAll}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium shadow-md transition-all text-sm text-white ${isBatchGenerating ? 'bg-red-600 hover:bg-red-700 animate-pulse' : 'bg-blue-600 hover:bg-blue-700'}`}
          >
            {isBatchGenerating ? (
              <>
                <Square className="w-4 h-4 fill-current" />
                Dừng lại
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                Tạo hàng loạt
              </>
            )}
          </button>
          <button 
            onClick={handleDownloadAll}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 font-medium shadow-md transition-all text-sm"
          >
            <Download className="w-4 h-4" />
            Download ZIP
          </button>
        </div>
      </div>

      {/* Script Table */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden flex flex-col">
        {/* Scroll wrapper to prevent crushing on small screens */}
        <div className="overflow-x-auto custom-scrollbar">
          {/* Enforce a minimum width so columns don't shrink too much */}
          <div className="min-w-[1600px]">
             {/* Adjusted Grid Columns: Script (320px) vs Visual (1fr) */}
            <div className="grid grid-cols-[60px_320px_1fr_140px_160px_160px_180px] gap-4 bg-gray-50 border-b border-gray-200 p-4 text-xs font-bold text-gray-500 uppercase tracking-wider items-center">
              <div className="text-center">STT</div>
              <div>Nội dung hiển thị</div>
              <div>Mô tả</div>
              <div>Style Prompt / Group</div>
              <div className="text-center">Ảnh mẫu (2)</div>
              <div>Nhân vật</div>
              <div>Visual Board</div>
            </div>

            <div className="divide-y divide-gray-100">
              {scenes.map((scene, index) => (
                <div 
                  key={scene.id} 
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, index)}
                  className={`grid grid-cols-[60px_320px_1fr_140px_160px_160px_180px] gap-4 p-4 items-stretch group hover:bg-blue-50/30 transition-colors cursor-default ${
                    draggedIndex === index ? 'opacity-40 bg-blue-50 border-2 border-dashed border-blue-300' : ''
                  }`}
                >
                  {/* STT */}
                  <div className="flex flex-col items-center justify-start gap-2 pt-2">
                    <div className="flex items-center justify-center gap-1 w-full">
                      <div className="cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-500">
                        <GripVertical className="w-4 h-4" />
                      </div>
                      <div className="w-8 text-center bg-gray-50 border border-gray-200 rounded py-1.5 text-sm font-bold text-gray-700 select-none">
                        {index + 1}
                      </div>
                    </div>
                    <button onClick={() => removeScene(scene.id)} className="text-gray-300 hover:text-red-400 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Script */}
                  <textarea
                    value={scene.script}
                    onChange={(e) => updateScene(scene.id, { script: e.target.value })}
                    className="w-full bg-transparent border border-transparent focus:bg-white focus:border-blue-200 rounded-lg p-3 outline-none resize-none h-40 text-sm text-gray-700 leading-relaxed"
                    placeholder="Text overlay content..."
                  />

                  {/* Description */}
                  <textarea
                    value={scene.visualDescription}
                    onChange={(e) => updateScene(scene.id, { visualDescription: e.target.value })}
                    className="w-full bg-transparent border border-transparent focus:bg-white focus:border-blue-200 rounded-lg p-3 outline-none resize-none h-40 text-sm text-gray-600 leading-relaxed"
                    placeholder="Describe the scene visuals..."
                  />

                  {/* Style Prompt / Group */}
                  <div className="relative h-40">
                    <textarea
                        value={scene.stylePrompt}
                        onChange={(e) => updateScene(scene.id, { stylePrompt: e.target.value })}
                        className="w-full h-full bg-transparent border border-transparent focus:bg-white focus:border-blue-200 rounded-lg p-3 outline-none resize-none text-xs text-purple-700 font-medium bg-purple-50/30"
                        placeholder="Enter style (e.g., 'Anime'). Same text = same style group."
                    />
                    <div className="absolute top-1 right-1 pointer-events-none opacity-20">
                        <Palette className="w-4 h-4" />
                    </div>
                  </div>

                  {/* Reference Images */}
                  <div className="grid grid-rows-2 gap-2 h-40">
                    {[0, 1].map((slotIndex) => (
                        <div key={slotIndex} className="relative border border-dashed border-gray-200 rounded-lg bg-gray-50/50 overflow-hidden group/ref flex items-center justify-center">
                            {scene.referenceImages && scene.referenceImages[slotIndex] ? (
                                <>
                                    <img src={scene.referenceImages[slotIndex]} alt={`Ref ${slotIndex + 1}`} className="w-full h-full object-cover" />
                                    <button 
                                    onClick={() => removeRowImage(scene.id, slotIndex)}
                                    className="absolute top-1 right-1 bg-white/90 p-1 rounded-full text-red-500 opacity-0 group-hover/ref:opacity-100 transition-opacity shadow-sm z-10"
                                    >
                                    <X className="w-3 h-3" />
                                    </button>
                                </>
                            ) : (
                                <div className="flex gap-2">
                                  <button 
                                      onClick={() => triggerRowUpload(scene.id, slotIndex)}
                                      className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded transition-colors"
                                      title="Upload from PC"
                                  >
                                      <Upload className="w-4 h-4" />
                                  </button>
                                  <div className="w-px h-4 bg-gray-300 self-center"></div>
                                  <button 
                                      onClick={() => openGalleryPicker(scene.id, slotIndex)}
                                      className="p-1.5 text-gray-400 hover:text-purple-500 hover:bg-purple-50 rounded transition-colors"
                                      title="Select from Gallery"
                                  >
                                      <Library className="w-4 h-4" />
                                  </button>
                                </div>
                            )}
                        </div>
                    ))}
                  </div>

                  {/* Characters */}
                  <div className="relative h-40">
                    <div className="h-full border border-gray-200 rounded-lg overflow-y-auto bg-white p-2 shadow-inner">
                        {characters.length === 0 ? (
                          <div className="text-xs text-gray-400 text-center pt-8">No characters added.</div>
                        ) : (
                          <div className="space-y-1">
                            {characters.map(char => {
                              const isSelected = scene.selectedCharacterIds?.includes(char.id);
                              return (
                                <div 
                                  key={char.id} 
                                  onClick={() => toggleCharacterSelection(scene.id, char.id)}
                                  className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${isSelected ? 'bg-blue-50 border border-blue-200' : 'hover:bg-gray-50 border border-transparent'}`}
                                >
                                  <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-blue-500 border-blue-500' : 'border-gray-300 bg-white'}`}>
                                    {isSelected && <Check className="w-3 h-3 text-white" />}
                                  </div>
                                  <span className="text-xs text-gray-700 truncate select-none font-medium">{char.name}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                    </div>
                  </div>

                  {/* Generated Image */}
                  <div className="flex flex-col gap-3">
                    {scene.generatedImage ? (
                      <div className="relative group/image rounded-lg overflow-hidden border border-gray-200 shadow-sm bg-gray-50 aspect-video w-full h-28">
                        <img src={scene.generatedImage.url} alt="Gen" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/image:opacity-100 transition-opacity flex items-center justify-center gap-1 backdrop-blur-[1px]">
                          <button 
                            onClick={() => setLightboxSceneId(scene.id)}
                            className="p-1.5 bg-white/20 hover:bg-white/40 text-white rounded-full"
                          >
                            <Maximize2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full h-28 bg-gray-50 border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center text-gray-400 gap-1">
                        {scene.isGenerating ? (
                          <div className="flex flex-col items-center gap-1">
                            <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-[10px]">Generating...</span>
                          </div>
                        ) : (
                          <ImageIcon className="w-6 h-6 opacity-30" />
                        )}
                      </div>
                    )}

                    <button
                      onClick={() => generateImageForScene(scene.id)}
                      disabled={scene.isGenerating || isBatchGenerating}
                      className="w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider shadow-sm hover:shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-1"
                    >
                      {scene.isGenerating ? '...' : (scene.generatedImage ? 'Tạo lại hình ảnh' : 'Tạo hình ảnh')}
                    </button>
                  </div>

                </div>
              ))}
              
              {scenes.length === 0 && (
                <div className="p-12 flex flex-col items-center justify-center text-gray-400">
                  <p className="mb-4">No scenes yet.</p>
                  <button onClick={handleAddScene} className="text-blue-600 hover:underline">Add row manually</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      <input 
        type="file" 
        ref={rowFileInputRef}
        onChange={handleRowImageUpload}
        className="hidden"
        accept="image/*"
      />

      {lightboxSceneId && (
        <ImageLightbox 
          scene={scenes[currentLightboxSceneIndex]}
          isOpen={true}
          onClose={() => setLightboxSceneId(null)}
          onNext={handleNextLightbox}
          onPrev={handlePrevLightbox}
          onUpdateImage={(newImg) => updateScene(lightboxSceneId, { generatedImage: newImg })}
          apiKey={apiKey}
        />
      )}

      {/* Gallery Picker Modal */}
      <GalleryPickerModal 
        isOpen={galleryPickerState.isOpen}
        onClose={() => setGalleryPickerState({ isOpen: false, sceneId: null, slotIndex: null })}
        images={galleryImages}
        onSelect={handleGallerySelection}
      />
    </div>
  );
};

export default TabScript;