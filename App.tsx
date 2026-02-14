import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ProjectData, HistoryStack, GeneratedImage, Character, Scene } from './types';
import ProjectHeader from './components/ProjectHeader';
import Footer from './components/Footer';
import TabScript from './components/TabScript';
import TabVisuals from './components/TabVisuals';
import TabCharacters from './components/TabCharacters';
import ApiKeyModal from './components/ApiKeyModal';
import { FileText, Image as ImageIcon, Users, RotateCcw } from 'lucide-react';

// --- Utils ---
const slugify = (text: string): string => {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD') // separate accents
    .replace(/[\u0300-\u036f]/g, '') // remove accents
    .replace(/\s+/g, '-') // spaces to dashes
    .replace(/[^\w\-]+/g, '') // remove non-words
    .replace(/\-\-+/g, '-') // collapse dashes
    .replace(/^-+/, '') // trim start
    .replace(/-+$/, ''); // trim end
};

const INITIAL_PROJECT: ProjectData = {
  id: 'new-project',
  name: '',
  scriptContent: '', // Legacy support
  generatedImages: [], // Legacy support
  characters: [],
  scenes: [],
  // globalStylePrompt removed
  aspectRatio: '16:9', // Default aspect ratio
  lastModified: Date.now(),
};

function App() {
  // --- State ---
  const [project, setProject] = useState<ProjectData>(INITIAL_PROJECT);
  const [history, setHistory] = useState<HistoryStack>([INITIAL_PROJECT]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [activeTab, setActiveTab] = useState<'script' | 'characters' | 'visuals'>('script');
  const [apiKey, setApiKey] = useState('');
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isHeaderSticky, setIsHeaderSticky] = useState(false);

  // References to avoid closure staleness in event listeners
  const projectRef = useRef(project);
  const historyRef = useRef(history);
  const historyIndexRef = useRef(historyIndex);

  // Sync refs
  useEffect(() => {
    projectRef.current = project;
    historyRef.current = history;
    historyIndexRef.current = historyIndex;
  }, [project, history, historyIndex]);

  // --- Actions ---

  const pushToHistory = useCallback((newProject: ProjectData) => {
    const currentHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
    const newHistory = [...currentHistory, newProject];
    
    // Limit history size to prevent memory issues with base64 images
    if (newHistory.length > 20) newHistory.shift();
    
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setProject(newProject);
  }, []);

  const updateProject = (updates: Partial<ProjectData>) => {
    const newProject = { ...project, ...updates, lastModified: Date.now() };
    pushToHistory(newProject);
  };

  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setProject(history[newIndex]);
    }
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setProject(history[newIndex]);
    }
  }, [history, historyIndex]);

  const handleSave = useCallback(() => {
    // Avoid circular structures if any, though ProjectData is simple JSON
    const dataStr = JSON.stringify(project, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const filename = project.name ? slugify(project.name) : 'untitled-project';
    link.href = url;
    link.download = `${filename}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [project]);

  const handleOpen = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const raw = JSON.parse(event.target?.result as string);
            
            // Migration/Validation for old files to new structure
            const loadedProject: ProjectData = {
              ...INITIAL_PROJECT,
              ...raw,
              characters: raw.characters || [],
              scenes: raw.scenes || [],
              // globalStylePrompt removed
              aspectRatio: raw.aspectRatio || '16:9'
            };

            // Fix data structure migration for scenes
            if (loadedProject.scenes.length > 0) {
              loadedProject.scenes = loadedProject.scenes.map((s: any) => {
                // Migrate single referenceImage to array
                let refs: string[] = [];
                if (s.referenceImages && Array.isArray(s.referenceImages)) {
                  refs = s.referenceImages;
                } else if (s.referenceImage) {
                  refs = [s.referenceImage];
                }

                return {
                  ...s,
                  stt: s.stt || s.number.toString(),
                  referenceImages: refs,
                  stylePrompt: s.stylePrompt || '', // ensure stylePrompt exists
                  selectedCharacterIds: s.selectedCharacterIds || (s.selectedCharacterId ? [s.selectedCharacterId] : [])
                };
              });
            }

            pushToHistory(loadedProject);
          } catch (error) {
            alert('Failed to load project file');
          }
        };
        reader.readAsText(file);
      }
    };
    input.click();
  }, [pushToHistory]);

  const handleZoom = useCallback((delta: number) => {
    setZoomLevel(prev => {
      const newZoom = Math.min(Math.max(prev + delta, 0.5), 3); // Limit 0.5x to 3x
      return parseFloat(newZoom.toFixed(2));
    });
  }, []);

  // --- Effects ---

  // Hotkeys & Scroll
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Save
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      // Open
      if ((e.ctrlKey || e.metaKey) && e.key === 'o') {
        e.preventDefault();
        handleOpen();
      }
      // Undo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
      // Redo
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z') {
        e.preventDefault();
        handleRedo();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        handleZoom(delta);
      }
    };

    const handleScroll = () => {
      if (window.scrollY > 50) {
        setIsHeaderSticky(true);
      } else {
        setIsHeaderSticky(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('scroll', handleScroll);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [handleSave, handleOpen, handleUndo, handleRedo, handleZoom]);

  // Load API Key from storage
  useEffect(() => {
    const storedKey = localStorage.getItem('gemini_api_key');
    if (storedKey) setApiKey(storedKey);
  }, []);

  const saveApiKey = (key: string) => {
    setApiKey(key);
    localStorage.setItem('gemini_api_key', key);
  };

  // --- Render ---

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30 selection:bg-blue-200 selection:text-blue-900 relative">
      
      {/* Background Lighting Effect */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-blue-400/5 blur-[120px] rounded-full pointer-events-none -z-10"></div>

      <ProjectHeader
        projectName={project.name}
        onNameChange={(name) => updateProject({ name: name.toUpperCase() })}
        onSave={handleSave}
        onOpen={handleOpen}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onApiSettings={() => setIsApiModalOpen(true)}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        isSticky={isHeaderSticky}
      />

      {/* Main Layout - Zoomable Context */}
      <div 
        className="transition-transform duration-200 ease-out origin-top w-full pt-24 pb-20"
        style={{ transform: `scale(${zoomLevel})` }}
      >
        {/* Tabs Navigation */}
        <div className="max-w-[1920px] mx-auto px-6 mb-8">
          <div className="inline-flex bg-white p-1.5 rounded-xl shadow-sm border border-gray-100">
            <button
              onClick={() => setActiveTab('script')}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'script' 
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' 
                  : 'text-gray-500 hover:text-blue-600 hover:bg-gray-50'
              }`}
            >
              <FileText className="w-4 h-4" />
              Script & Scenes
            </button>
            <button
              onClick={() => setActiveTab('characters')}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'characters' 
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' 
                  : 'text-gray-500 hover:text-blue-600 hover:bg-gray-50'
              }`}
            >
              <Users className="w-4 h-4" />
              Characters
            </button>
            <button
              onClick={() => setActiveTab('visuals')}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                activeTab === 'visuals' 
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' 
                  : 'text-gray-500 hover:text-blue-600 hover:bg-gray-50'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              Gallery
            </button>
          </div>
        </div>

        {/* Tab Content */}
        
        {/* New Script Table */}
        <TabScript 
          active={activeTab === 'script'}
          scenes={project.scenes}
          characters={project.characters}
          galleryImages={project.generatedImages} // PASS GALLERY IMAGES HERE
          aspectRatio={project.aspectRatio}
          onUpdateScenes={(scenes) => updateProject({ scenes })}
          onUpdateAspectRatio={(ratio) => updateProject({ aspectRatio: ratio })}
          apiKey={apiKey}
        />

        {/* New Character Manager */}
        <TabCharacters
          active={activeTab === 'characters'}
          characters={project.characters}
          onUpdateCharacters={(chars) => updateProject({ characters: chars })}
        />

        {/* Legacy Visuals (Gallery) */}
        <TabVisuals 
          active={activeTab === 'visuals'}
          images={project.generatedImages}
          onUpdateImages={(imgs) => updateProject({ generatedImages: imgs })}
          apiKey={apiKey}
        />

        <Footer />
      </div>

      {/* "Bubble" Elements - Not Zoomed */}
      
      {/* Reset Zoom Bubble */}
      {zoomLevel !== 1 && (
        <div className="fixed top-24 right-8 z-50 animate-in fade-in slide-in-from-right-4 duration-300">
          <div className="flex items-center bg-white shadow-lg rounded-full border border-blue-100 overflow-hidden">
             <div className="px-3 py-2 text-xs font-bold text-blue-800 bg-blue-50 border-r border-blue-100">
               {Math.round(zoomLevel * 100)}%
             </div>
             <button
               onClick={() => setZoomLevel(1)}
               className="p-2 hover:bg-blue-50 text-blue-600 transition-colors"
               title="Reset Zoom"
             >
               <RotateCcw className="w-4 h-4" />
             </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <ApiKeyModal 
        isOpen={isApiModalOpen}
        onClose={() => setIsApiModalOpen(false)}
        currentKey={apiKey}
        onSave={saveApiKey}
      />
    </div>
  );
}

export default App;