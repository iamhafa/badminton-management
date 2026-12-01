/** Khung xám giữ chỗ trong lúc tải thống kê lần đầu: 4 ô số liệu, lịch và bảng xếp hạng. */
export default function StatisticsSkeleton() {
  return (
    <div role="status" aria-label="Đang tải thống kê" className="flex animate-pulse flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i: number) => (
          <div key={i} className="flex flex-col gap-2 rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
            <div className="h-3 w-1/2 rounded bg-gray-100" />
            <div className="h-5 w-2/3 rounded bg-gray-100" />
          </div>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="h-80 rounded-2xl border border-gray-100 bg-white shadow-sm" />
        <div className="h-80 rounded-2xl border border-gray-100 bg-white shadow-sm" />
      </div>
    </div>
  );
}
