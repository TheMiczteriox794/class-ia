'use client';

import React, { useEffect, useState } from 'react';
import { Clock, Lock, AlertTriangle } from 'lucide-react';

interface StrictDeadlineBannerProps {
  dueAt: string;
  onDeadlineStatusChange?: (isExpired: boolean) => void;
}

export function StrictDeadlineBanner({
  dueAt,
  onDeadlineStatusChange,
}: StrictDeadlineBannerProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() => {
    return new Date(dueAt).getTime() - Date.now();
  });

  useEffect(() => {
    const updateTimer = () => {
      const diff = new Date(dueAt).getTime() - Date.now();
      setRemainingMs(diff);
      onDeadlineStatusChange?.(diff <= 0);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [dueAt, onDeadlineStatusChange]);

  const isExpired = remainingMs <= 0;
  const isUrgent = !isExpired && remainingMs <= 1000 * 60 * 60 * 2; // Menos de 2 horas

  const formatCountdown = (ms: number) => {
    if (ms <= 0) return '00d 00h 00m 00s';
    const totalSeconds = Math.floor(ms / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(days)}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  };

  return (
    <div
      className={`flex flex-col justify-between gap-2 rounded-2xl border p-4 sm:flex-row sm:items-center ${
        isExpired
          ? 'border-rose-300 bg-rose-50 text-rose-900'
          : isUrgent
          ? 'border-amber-300 bg-amber-50 text-amber-900'
          : 'border-indigo-200 bg-indigo-50/70 text-indigo-950'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {isExpired ? (
          <Lock className="h-5 w-5 shrink-0 text-rose-600" />
        ) : isUrgent ? (
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
        ) : (
          <Clock className="h-5 w-5 shrink-0 text-indigo-600" />
        )}

        <div>
          <p className="text-xs font-bold uppercase tracking-wider">
            {isExpired
              ? 'Entrega Cerrada Automáticamente (Bloqueo Estricto)'
              : 'Fecha y Hora Estricta de Cierre'}
          </p>
          <p className="text-xs opacity-80">
            Límite: {new Date(dueAt).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-start sm:self-center">
        <span
          className={`rounded-xl px-3.5 py-1.5 font-mono text-xs font-extrabold tracking-wider sm:text-sm ${
            isExpired
              ? 'bg-rose-600 text-white'
              : isUrgent
              ? 'bg-amber-600 text-white'
              : 'bg-white text-indigo-900 shadow-sm'
          }`}
        >
          {isExpired ? 'PLAZO VENCIDO' : formatCountdown(remainingMs)}
        </span>
      </div>
    </div>
  );
}
