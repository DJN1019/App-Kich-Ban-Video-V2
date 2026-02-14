import React, { useRef } from 'react';
import { Upload, X, Star, Trash2, Plus } from 'lucide-react';
import { Character } from '../types';

interface TabCharactersProps {
  characters: Character[];
  onUpdateCharacters: (chars: Character[]) => void;
  active: boolean;
}

const TabCharacters: React.FC<TabCharactersProps> = ({ characters, onUpdateCharacters, active }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeCharIdRef = useRef<string | null>(null);

  const handleAddCharacter = () => {
    const newChar: Character = {
      id: Date.now().toString(),
      name: '',
      description: '',
      images: [],
      isDefault: characters.length === 0 // First one is default
    };
    onUpdateCharacters([...characters, newChar]);
  };

  const updateCharacter = (id: string, updates: Partial<Character>) => {
    const newChars = characters.map(c => c.id === id ? { ...c, ...updates } : c);
    onUpdateCharacters(newChars);
  };

  const removeCharacter = (id: string) => {
    const newChars = characters.filter(c => c.id !== id);
    onUpdateCharacters(newChars);
  };

  const handleSetDefault = (id: string) => {
    const newChars = characters.map(c => ({
      ...c,
      isDefault: c.id === id
    }));
    onUpdateCharacters(newChars);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, charId: string) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // Limit to 5 images total
    const character = characters.find(c => c.id === charId);
    if (!character) return;
    
    const remainingSlots = 5 - character.images.length;
    const filesToProcess = Array.from(files).slice(0, remainingSlots);

    const readers = filesToProcess.map((file: File) => {
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          resolve(reader.result as string);
        };
        reader.readAsDataURL(file);
      });
    });

    Promise.all(readers).then(newImages => {
      updateCharacter(charId, { images: [...character.images, ...newImages] });
      if (fileInputRef.current) fileInputRef.current.value = '';
    });
  };

  const triggerUpload = (charId: string) => {
    activeCharIdRef.current = charId;
    fileInputRef.current?.click();
  };

  const removeImage = (charId: string, imgIndex: number) => {
    const character = characters.find(c => c.id === charId);
    if (!character) return;
    const newImages = [...character.images];
    newImages.splice(imgIndex, 1);
    updateCharacter(charId, { images: newImages });
  };

  return (
    <div className={`w-full max-w-7xl mx-auto py-8 ${active ? 'block' : 'hidden'}`}>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800 uppercase tracking-wide">Character Management</h2>
        <button
          onClick={handleAddCharacter}
          className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg hover:shadow-blue-500/30 transition-all font-bold"
        >
          <Plus className="w-5 h-5" />
          Add Character
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {characters.map((char) => (
          <div 
            key={char.id} 
            className={`bg-white rounded-xl shadow-md border-2 transition-all p-5 relative group ${char.isDefault ? 'border-blue-500 shadow-blue-100' : 'border-gray-100'}`}
          >
            {/* Header / Actions */}
            <div className="flex justify-between items-start mb-4">
              <button 
                onClick={() => handleSetDefault(char.id)}
                className={`p-2 rounded-full transition-colors ${char.isDefault ? 'text-yellow-400 bg-yellow-50' : 'text-gray-300 hover:text-yellow-400'}`}
                title="Set as Default Character"
              >
                <Star className={`w-5 h-5 ${char.isDefault ? 'fill-yellow-400' : ''}`} />
              </button>
              <button 
                onClick={() => removeCharacter(char.id)}
                className="p-2 text-gray-300 hover:text-red-500 transition-colors"
                title="Delete Character"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>

            {/* Inputs */}
            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Character Name</label>
                <input 
                  type="text" 
                  value={char.name}
                  onChange={(e) => updateCharacter(char.id, { name: e.target.value })}
                  placeholder="e.g. John Doe"
                  className="w-full px-3 py-2 bg-gray-50 text-gray-900 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Visual Description & Style</label>
                <textarea 
                  value={char.description}
                  onChange={(e) => updateCharacter(char.id, { description: e.target.value })}
                  placeholder="e.g. Wears a torn brown jacket, messy hair, always looks tired..."
                  className="w-full px-3 py-2 bg-gray-50 text-gray-900 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none h-24 text-sm"
                />
              </div>
            </div>

            {/* Image Upload Area */}
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2 flex justify-between">
                <span>Reference Images ({char.images.length}/5)</span>
              </label>
              
              <div className="grid grid-cols-3 gap-2">
                {char.images.map((img, idx) => (
                  <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 group/img">
                    <img src={img} alt="Ref" className="w-full h-full object-cover" />
                    <button 
                      onClick={() => removeImage(char.id, idx)}
                      className="absolute inset-0 bg-black/50 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                
                {char.images.length < 5 && (
                  <button 
                    onClick={() => triggerUpload(char.id)}
                    className="aspect-square rounded-lg border-2 border-dashed border-blue-200 bg-blue-50/50 hover:bg-blue-50 hover:border-blue-400 transition-all flex flex-col items-center justify-center text-blue-400 gap-1"
                  >
                    <Upload className="w-5 h-5" />
                    <span className="text-[10px] font-bold">UPLOAD</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}

        {characters.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-20 bg-white/50 border-2 border-dashed border-gray-300 rounded-xl">
             <p className="text-gray-500 font-medium mb-4">No characters added yet.</p>
             <button onClick={handleAddCharacter} className="text-blue-600 hover:underline font-bold">Create your first character</button>
          </div>
        )}
      </div>

      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={(e) => activeCharIdRef.current && handleImageUpload(e, activeCharIdRef.current)}
        className="hidden" 
        multiple 
        accept="image/*"
      />
    </div>
  );
};

export default TabCharacters;