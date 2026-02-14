import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import UserGuideModal from './UserGuideModal';

const Footer: React.FC = () => {
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  return (
    <>
      <footer className="w-full py-6 mt-12 bg-white border-t border-gray-100 flex justify-between items-center px-8 shadow-sm relative z-10">
        
        {/* Left Side: Credits */}
        <div className="text-sm text-gray-500 font-medium flex items-center gap-1">
          <span>Prompting by</span>
          <a 
            href="https://ngocvaxiu.com/thiet-ke/" 
            target="_blank" 
            rel="noopener noreferrer" 
            className="text-blue-600 hover:text-indigo-600 transition-colors font-bold hover:underline"
          >
            Duy Ngoc
          </a>
        </div>

        {/* Right Side: User Guide */}
        <button 
          onClick={() => setIsGuideOpen(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 transition-all text-sm font-bold border border-blue-200 shadow-sm"
        >
          <HelpCircle className="w-4 h-4" />
          Hướng dẫn sử dụng
        </button>

      </footer>

      {/* User Guide Modal */}
      <UserGuideModal 
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </>
  );
};

export default Footer;