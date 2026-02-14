import React from 'react';
import { createPortal } from 'react-dom';
import { X, BookOpen, Layers, Users, Image as ImageIcon, Key, Wand2, Palette } from 'lucide-react';

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const UserGuideModal: React.FC<UserGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const content = (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl bg-white rounded-xl shadow-2xl flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200 border border-blue-100">
        
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-white rounded-t-xl">
          <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-blue-600" />
            Hướng dẫn sử dụng App Kịch Bản Video
          </h2>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-2 rounded-full transition-all"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8 space-y-8 bg-white">
          
          {/* Section 1: Setup */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2">
              <Key className="w-5 h-5 text-yellow-500" />
              1. Cấu hình ban đầu
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Để tạo hình ảnh AI, bạn cần có <strong>Gemini API Key</strong>. Nhấn vào biểu tượng bánh răng <span className="inline-block bg-gray-100 px-1 rounded">⚙️</span> ở góc trên bên phải màn hình để nhập khóa API của bạn. Khóa được lưu cục bộ trên trình duyệt của bạn.
            </p>
          </section>

          {/* Section 2: Script Board */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2">
              <Layers className="w-5 h-5 text-blue-600" />
              2. Script & Scene Board (Bảng kịch bản)
            </h3>
            <ul className="list-disc pl-5 space-y-2 text-sm text-gray-600">
              <li><strong>Tạo hàng loạt / Import Excel:</strong> Bạn có thể thêm từng cảnh thủ công hoặc Upload file Excel kịch bản có sẵn.</li>
              <li><strong>Cột "Style Prompt / Group":</strong> Đây là tính năng quan trọng để đồng nhất phong cách.
                <ul className="list-circle pl-5 mt-1 text-gray-500 space-y-1">
                   <li>Nhập tên phong cách (ví dụ: "Anime", "Cinematic") vào ô này.</li>
                   <li>Các hàng có <strong>cùng nội dung Style Prompt</strong> sẽ được AI hiểu là cùng một nhóm.</li>
                   <li>Khi tạo ảnh, AI sẽ nhìn vào ảnh của hàng trước đó (trong cùng nhóm) để vẽ ảnh tiếp theo, giúp nhân vật và màu sắc đồng bộ hơn.</li>
                </ul>
              </li>
              <li><strong>Chọn nhân vật:</strong> Tích chọn nhân vật ở cột "Nhân vật". AI sẽ bắt buộc vẽ nhân vật đó vào trong hình. Nếu không chọn ai, AI sẽ vẽ cảnh vật/background.</li>
              <li><strong>Ảnh mẫu (Reference):</strong> Upload ảnh từ máy hoặc chọn từ Gallery để AI dựa theo bố cục đó.</li>
            </ul>
          </section>

          {/* Section 3: Characters */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2">
              <Users className="w-5 h-5 text-green-600" />
              3. Characters (Quản lý nhân vật)
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Tạo hồ sơ nhân vật (Tên, Mô tả ngoại hình) và upload các ảnh mẫu của nhân vật đó. Dữ liệu này giúp AI vẽ nhân vật chính xác hơn trong các cảnh quay.
            </p>
          </section>

          {/* Section 4: Visuals */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2 border-b border-gray-100 pb-2">
              <ImageIcon className="w-5 h-5 text-purple-600" />
              4. Gallery (Thư viện ảnh)
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              Nơi lưu trữ tất cả hình ảnh đã tạo. Bạn có thể:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-gray-600">
              <li>Tạo ảnh tự do (không cần kịch bản) bằng cách nhập Prompt.</li>
              <li>Upload ảnh từ máy tính vào kho chung.</li>
              <li>Phóng to ảnh để xem chi tiết, tải xuống hoặc dùng tính năng <strong>Refine</strong> (sửa ảnh) để thay đổi chi tiết nhỏ.</li>
            </ul>
          </section>

          {/* Section 5: Tips */}
          <section className="bg-blue-50 p-4 rounded-lg border border-blue-100">
            <h3 className="text-sm font-bold text-blue-800 flex items-center gap-2 mb-2">
              <Wand2 className="w-4 h-4" />
              Mẹo nhỏ
            </h3>
            <p className="text-xs text-blue-700">
              Muốn ảnh đẹp và đồng nhất? Hãy điền mô tả chi tiết ở cảnh đầu tiên của một nhóm Style, sau đó các cảnh sau chỉ cần mô tả hành động, AI sẽ tự lấy phong cách từ cảnh đầu tiên.
            </p>
          </section>

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 flex justify-end bg-gray-50 rounded-b-xl">
          <button 
            onClick={onClose}
            className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition-colors shadow-md"
          >
            Đã hiểu
          </button>
        </div>

      </div>
    </div>
  );

  return createPortal(content, document.body);
};

export default UserGuideModal;