
export interface ProjectData {
  id: string;
  name: string;
  // Deprecated simple content, replaced by scenes
  scriptContent: string; 
  // Deprecated simple images, replaced by scene images
  generatedImages: GeneratedImage[];
  
  // New Structures
  characters: Character[];
  scenes: Scene[];
  // globalStylePrompt removed as requested
  aspectRatio: string; // "16:9", "1:1", "9:16", etc.
  
  lastModified: number;
}

export interface Character {
  id: string;
  name: string;
  description: string; // Physical appearance/style
  images: string[]; // Base64 data strings
  isDefault: boolean;
}

export interface Scene {
  id: string;
  number: number;
  stt: string; // Custom label (e.g. "NV1", "33")
  script: string; // Content/Dialogue
  visualDescription: string; // Context/Visuals
  stylePrompt: string; // New: Shared style prompt / Group ID
  referenceImages: string[]; // Array of base64 strings (Up to 2)
  selectedCharacterIds: string[]; // IDs of the characters (Multi-select)
  generatedImage: GeneratedImage | null;
  isGenerating: boolean;
}

export interface GeneratedImage {
  id: string;
  url: string; // Base64 or Blob URL
  prompt: string;
  timestamp: number;
}

export interface AppState {
  project: ProjectData;
  zoomLevel: number;
  apiKey: string;
  activeTab: 'script' | 'characters' | 'visuals' | 'settings';
}

export type HistoryStack = ProjectData[];
