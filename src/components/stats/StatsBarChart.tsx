import React, { useEffect, useRef } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { FairnessStat, Person } from '../../types/duty.types';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Title,
  ChartDataLabels
);

export type ChartVariant = 'heSo' | 'earlyLate' | 'weekday';

interface StatsBarChartProps {
  rows: FairnessStat[];
  personnel?: Person[];
  variant: ChartVariant;
  title?: string;
  height?: number;
}

export const StatsBarChart: React.FC<StatsBarChartProps> = ({
  rows,
  personnel = [],
  variant,
  title,
  height = 280,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const fullNameMap: Record<string, string> = {};
    personnel.forEach((p) => {
      if (p.fullName) fullNameMap[p.name] = p.fullName;
    });
    const labels = rows.map((r) => fullNameMap[r.name] || r.name);

    if (variant === 'heSo') {
      chartRef.current = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Hệ số (Chuẩn 1.00)',
              data: rows.map((r) => r.heSo),
              backgroundColor: rows.map((r) =>
                r.levelCode === 'high'
                  ? '#FF1744'
                  : r.levelCode === 'low'
                  ? '#f59e0b'
                  : '#10B981'
              ),
              borderRadius: 6,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 240 },
          plugins: {
            title: {
              display: Boolean(title),
              text: title,
              font: { family: 'Inter', size: 12, weight: 'bold' },
              color: '#111318',
            },
            legend: { display: false },
            datalabels: {
              anchor: 'end',
              align: 'right',
              color: '#111318',
              font: { family: 'Inter', size: 10, weight: 'bold' },
              formatter: (v: number) => v.toFixed(2),
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              suggestedMax: 1.35,
              grid: { color: '#e2e8f0' },
            },
            y: {
              ticks: { font: { family: 'Inter', size: 11, weight: 'bold' } },
              grid: { display: false },
            },
          },
        },
      });
    } else if (variant === 'earlyLate') {
      chartRef.current = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Sớm (18-24h)',
              data: rows.map((r) => r.early),
              backgroundColor: '#38bdf8',
              stack: 's',
              borderRadius: 3,
            },
            {
              label: 'Khuya (00-06h)',
              data: rows.map((r) => r.late),
              backgroundColor: '#10B981',
              stack: 's',
              borderRadius: 3,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 240 },
          plugins: {
            title: {
              display: Boolean(title),
              text: title,
              font: { family: 'Inter', size: 12, weight: 'bold' },
              color: '#111318',
            },
            legend: {
              position: 'top',
              labels: { font: { family: 'Inter', size: 11, weight: 'bold' }, boxWidth: 10 },
            },
            datalabels: {
              color: '#ffffff',
              font: { family: 'Inter', size: 9, weight: 'bold' },
              formatter: (v: number) => (v >= 2 ? v : ''),
            },
          },
          scales: {
            x: { stacked: true, beginAtZero: true, grid: { color: '#e2e8f0' } },
            y: {
              stacked: true,
              ticks: { font: { family: 'Inter', size: 11, weight: 'bold' } },
              grid: { display: false },
            },
          },
        },
      });
    } else {
      chartRef.current = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Tối T6',
              data: rows.map((r) => r.fri),
              backgroundColor: '#f59e0b',
              stack: 'd',
              borderRadius: 3,
            },
            {
              label: 'Tối T7',
              data: rows.map((r) => r.sat),
              backgroundColor: '#FF1744',
              stack: 'd',
              borderRadius: 3,
            },
            {
              label: 'Ngày khác',
              data: rows.map((r) => r.otherDays),
              backgroundColor: '#94a3b8',
              stack: 'd',
              borderRadius: 3,
            },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 240 },
          plugins: {
            title: {
              display: Boolean(title),
              text: title,
              font: { family: 'Inter', size: 12, weight: 'bold' },
              color: '#111318',
            },
            legend: {
              position: 'top',
              labels: { font: { family: 'Inter', size: 11, weight: 'bold' }, boxWidth: 10 },
            },
            datalabels: {
              color: '#ffffff',
              font: { family: 'Inter', size: 9, weight: 'bold' },
              formatter: (v: number) => (v >= 2 ? v : ''),
            },
          },
          scales: {
            x: { stacked: true, beginAtZero: true, grid: { color: '#e2e8f0' } },
            y: {
              stacked: true,
              ticks: { font: { family: 'Inter', size: 11, weight: 'bold' } },
              grid: { display: false },
            },
          },
        },
      });
    }

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [rows, personnel, variant, title]);

  const dynamicHeight = Math.max(height, rows.length * 28 + 48);

  return (
    <div style={{ height: `${dynamicHeight}px` }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};
