import { Card, CardContent } from '@/components/ui/card';
import { CalendarX } from 'lucide-react';

/** Tháng đang xem (với bộ lọc nhóm hiện tại) không có buổi chơi nào. */
export default function StatisticsEmptyMonth() {
  return (
    <Card className="border border-dashed ring-0">
      <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-emerald-50">
          <CalendarX className="size-6 text-emerald-600" />
        </div>
        <p className="font-semibold text-gray-800">Tháng này chưa có buổi chơi nào</p>
        <p className="text-xs text-muted-foreground">Chuyển sang tháng khác hoặc chọn nhóm khác để xem thống kê.</p>
      </CardContent>
    </Card>
  );
}
