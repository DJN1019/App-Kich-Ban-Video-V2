import React, { useRef, useEffect } from 'react';
import { Save, FolderOpen, Undo, Redo, Settings } from 'lucide-react';

interface ProjectHeaderProps {
  projectName: string;
  onNameChange: (name: string) => void;
  onSave: () => void;
  onOpen: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onApiSettings: () => void;
  canUndo: boolean;
  canRedo: boolean;
  isSticky: boolean;
}

const ProjectHeader: React.FC<ProjectHeaderProps> = ({
  projectName,
  onNameChange,
  onSave,
  onOpen,
  onUndo,
  onRedo,
  onApiSettings,
  canUndo,
  canRedo,
  isSticky
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // In a real app, we would read the file here. 
      // For this implementation, we'll simulate the open trigger in the parent.
      // We are just using the ref to trigger the click.
      onOpen(); 
    }
  };

  return (
    <header 
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        isSticky 
          ? 'bg-white/80 backdrop-blur-md shadow-sm border-b border-blue-100 py-2' 
          : 'bg-white py-4 border-b border-gray-100'
      }`}
    >
      <div className="max-w-[1920px] mx-auto px-6 flex items-center justify-between">
        
        {/* Left: App Name */}
        <div className="flex items-center gap-2 min-w-[200px]">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
            DN
          </div>
          <h1 className="text-xl font-bold text-gray-800 tracking-tight">
            App Kich Ban Video
          </h1>
        </div>

        {/* Center: Project Name */}
        <div className="flex-1 flex justify-center px-4">
          <input
            type="text"
            value={projectName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="NHẬP TÊN DỰ ÁN TẠI ĐÂY"
            className={`
              w-full max-w-lg text-center bg-transparent outline-none font-bold uppercase tracking-wide transition-all
              placeholder:text-gray-300 placeholder:font-normal focus:placeholder:text-gray-200
              ${projectName ? 'text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600 scale-105' : 'text-gray-800'}
              ${isSticky ? 'text-lg' : 'text-2xl'}
            `}
          />
        </div>

        {/* Right: Controls */}
        <div className="flex items-center gap-3 min-w-[200px] justify-end">
          <div className="flex items-center bg-gray-50 rounded-lg p-1 mr-2 border border-gray-200">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              className={`p-2 rounded-md transition-all ${canUndo ? 'hover:bg-white hover:shadow-sm text-gray-700' : 'text-gray-300 cursor-not-allowed'}`}
              title="Undo (Ctrl+Z)"
            >
              <Undo className="w-4 h-4" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              className={`p-2 rounded-md transition-all ${canRedo ? 'hover:bg-white hover:shadow-sm text-gray-700' : 'text-gray-300 cursor-not-allowed'}`}
              title="Redo (Ctrl+Shift+Z)"
            >
              <Redo className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={onSave}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 hover:border-blue-300 transition-all font-medium text-sm shadow-sm"
            title="Save Project (Ctrl+S)"
          >
            <Save className="w-4 h-4" />
            Save
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 transition-all font-medium text-sm shadow-sm"
            title="Open Project (Ctrl+O)"
          >
            <FolderOpen className="w-4 h-4" />
            Open
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept=".json"
            onChange={handleFileChange}
          />

          <button
            onClick={onApiSettings}
            className="p-2 rounded-full text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition-all"
            title="API Key Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default ProjectHeader;