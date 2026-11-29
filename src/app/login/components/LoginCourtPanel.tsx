import Image from 'next/image';

/**
 * Mặt sân cầu lông tối giản cho cột trái (desktop) hoặc banner trên (mobile) ở trang `/login`.
 * Điểm nhấn là đường kẻ vạch sân SVG sắc nét trên nền xanh sân #0a6c44.
 */
export default function LoginCourtPanel() {
  return (
    <div className="relative flex flex-col justify-between overflow-hidden bg-[#0a6c44] p-6 text-white sm:p-8 md:p-10">
      {/* Đường kẻ vạch sân cầu lông hình học */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 500"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full opacity-[0.14]"
      >
        <rect x="24" y="24" width="352" height="452" fill="none" stroke="white" strokeWidth="2" />
        <rect x="48" y="24" width="304" height="452" fill="none" stroke="white" strokeWidth="1.5" />
        <line x1="24" y1="250" x2="376" y2="250" stroke="white" strokeWidth="2.5" strokeDasharray="6 4" />
        <line x1="24" y1="168" x2="376" y2="168" stroke="white" strokeWidth="1.5" />
        <line x1="24" y1="332" x2="376" y2="332" stroke="white" strokeWidth="1.5" />
        <line x1="200" y1="24" x2="200" y2="168" stroke="white" strokeWidth="1.5" />
        <line x1="200" y1="332" x2="200" y2="476" stroke="white" strokeWidth="1.5" />
      </svg>

      {/* Brand */}
      <div className="relative z-10 flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#f6c343]/15 p-1.5 ring-1 ring-white/20">
          <Image
            src="/favicon/android-chrome-192x192.png"
            alt="CLB Cầu Lông"
            width={40}
            height={40}
            className="size-full object-contain"
            priority
          />
        </div>
        <div className="flex flex-col">
          <span className="text-lg font-bold tracking-tight text-white">CLB Cầu Lông</span>
          <span className="text-xs text-emerald-100/85">Tính tiền sân &amp; quản lý sinh hoạt</span>
        </div>
      </div>

      {/* Ghi chú chế độ Hybrid */}
      <div className="relative z-10 mt-6 hidden flex-col gap-3 md:flex">
        <p className="text-base font-medium leading-relaxed text-white/95">Minh bạch tiền sân, cầu, nước sau mỗi buổi đánh.</p>
        <p className="text-sm leading-relaxed text-emerald-100/85">
          Thành viên có thể xem <strong>Thống kê</strong> và <strong>Lịch sử</strong> tự do không cần đăng nhập. Đăng nhập để tính
          tiền, đánh dấu thu chi và quản lý nhóm.
        </p>
      </div>
    </div>
  );
}
