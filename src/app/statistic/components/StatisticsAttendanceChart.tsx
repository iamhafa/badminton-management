'use client';

import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import { cn } from 'cn';
import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts';
import { joinNames, TAttendanceTier, type TLeaderboard } from '../utils/stats.util';

const CHART_CONFIG = {
  peopleCount: {
    label: 'Số người',
    color: '#059669',
  },
} satisfies ChartConfig;

interface DistributionPoint {
  label: string;
  count: number;
  peopleCount: number;
  memberNames: string;
}

/**
 * Biểu đồ phân bố chuyên cần theo mức: trục ngang là số buổi tham gia (nhiều nhất bên trái),
 * chiều cao cột là số thành viên đạt mức đó.
 */
export default function StatisticsAttendanceChart({ board }: { board: TLeaderboard }) {
  const data: DistributionPoint[] = board.tiers.map((tier: TAttendanceTier) => ({
    label: `${tier.count} buổi`,
    count: tier.count,
    peopleCount: tier.members.length,
    memberNames: joinNames(tier.members.map((m) => m.name)),
  }));

  const maxPeople = data.reduce((max, item) => Math.max(max, item.peopleCount), 1);

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-3.5 shadow-sm sm:p-5">
      <header className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="flex items-center gap-2 text-base font-bold text-gray-900">
            <BarChart3 className="size-4 shrink-0 text-[#059669]" aria-hidden />
            Phân bố chuyên cần
          </h3>
          <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs text-gray-500">
            <span className={cn('size-2 rounded-full', board.color.dot)} />
            {board.groupName}
          </span>
        </div>
        <p className="text-xs text-gray-500">
          Số thành viên theo từng mức tham gia trên tổng {board.sessionCount} buổi. Khách vãng lai không tính.
        </p>
      </header>

      {data.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">Nhóm chưa có thành viên nào.</p>
      ) : (
        <ChartContainer config={CHART_CONFIG} className="h-60 w-full">
          <BarChart data={data} margin={{ top: 28, right: 12, left: -20, bottom: 4 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 12, fill: '#374151' }} />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              domain={[0, maxPeople]}
              tick={{ fontSize: 11, fill: '#6b7280' }}
            />
            <ChartTooltip
              cursor={{ fill: '#ecfdf5' }}
              content={({ active, payload }) => {
                const point = payload?.[0]?.payload as DistributionPoint | undefined;
                if (!active || !point) return null;
                return (
                  <div className="max-w-64 rounded-lg border border-border/60 bg-background px-3 py-2 text-xs shadow-xl">
                    <p className="font-semibold text-gray-900">
                      {point.count}/{board.sessionCount} buổi · {point.peopleCount} người
                    </p>
                    <p className="mt-1 leading-relaxed text-gray-600">{point.memberNames}</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="peopleCount" fill="var(--color-peopleCount)" radius={[6, 6, 0, 0]} maxBarSize={56}>
              <LabelList
                dataKey="peopleCount"
                content={({ x, y, width, value }) => {
                  if (!value) return null;
                  const centerX = Number(x ?? 0) + Number(width ?? 0) / 2;
                  const topY = Number(y ?? 0) - 8;
                  return (
                    <text x={centerX} y={topY} textAnchor="middle" fontSize={11} fontWeight={600} fill="#065f46">
                      {value} người
                    </text>
                  );
                }}
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
    </article>
  );
}
