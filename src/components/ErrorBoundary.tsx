import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#1F201E] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5E1D8] rounded-2xl p-8 space-y-5">
            <h1 className="font-editorial text-2xl font-semibold text-[#1F201E]">
              Đã xảy ra sự cố kết nối
            </h1>
            <p className="text-sm text-[#5E5E59] leading-relaxed">
              Ứng dụng gặp lỗi khi đồng bộ dữ liệu học tập. Bạn có thể tải lại trang để tiếp tục.
            </p>
            <div className="bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl p-4 text-xs text-[#5E5E59] break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#5F7A68] hover:bg-[#4B6353] text-white font-medium text-sm transition-colors cursor-pointer"
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
