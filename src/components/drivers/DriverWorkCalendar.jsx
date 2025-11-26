import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar, CheckCircle, XCircle, AlertCircle, MinusCircle, Briefcase, Palmtree, Thermometer, UserX } from 'lucide-react';
import { toast } from 'sonner';

export default function DriverWorkCalendar({ driver }) {
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const queryClient = useQueryClient();

  const { data: workLogs = [] } = useQuery({
    queryKey: ['driver-work-logs', driver.id],
    queryFn: () => base44.entities.DriverWorkLog.filter({ driver_id: driver.id }, '-date'),
  });

  const createLogMutation = useMutation({
    mutationFn: (data) => base44.entities.DriverWorkLog.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver-work-logs'] });
      toast.success('יום עבודה נוסף');
    },
  });

  const updateLogMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.DriverWorkLog.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver-work-logs'] });
      toast.success('יום עבודה עודכן');
    },
  });

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    
    for (let d = new Date(firstDay); d <= lastDay; d.setDate(d.getDate() + 1)) {
      days.push(new Date(d));
    }
    
    return days;
  };

  const getLogForDate = (date) => {
    const dateStr = date.toISOString().split('T')[0];
    return workLogs.find(log => log.date === dateStr);
  };

  const toggleDayStatus = (date, currentStatus) => {
    const dateStr = date.toISOString().split('T')[0];
    const existingLog = getLogForDate(date);
    
    const statusCycle = ['עבד', 'חופש', 'מחלה', 'היעדרות'];
    const currentIndex = statusCycle.indexOf(currentStatus || '');
    const nextStatus = statusCycle[(currentIndex + 1) % statusCycle.length];
    
    if (existingLog) {
      if (currentIndex === statusCycle.length - 1) {
        // If we're at the end of the cycle, don't update (or you could delete)
        return;
      }
      updateLogMutation.mutate({
        id: existingLog.id,
        data: { status: nextStatus }
      });
    } else {
      createLogMutation.mutate({
        driver_id: driver.id,
        driver_name: driver.name,
        date: dateStr,
        status: 'עבד'
      });
    }
  };

  const days = getDaysInMonth(selectedMonth);
  
  const changeMonth = (offset) => {
    setSelectedMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + offset);
      return newDate;
    });
  };

  const statusConfig = {
    'עבד': { icon: Briefcase, color: 'bg-green-100 text-green-700 border-green-300', bgColor: 'bg-green-500', label: 'עבד' },
    'חופש': { icon: Palmtree, color: 'bg-blue-100 text-blue-700 border-blue-300', bgColor: 'bg-blue-500', label: 'חופש' },
    'מחלה': { icon: Thermometer, color: 'bg-red-100 text-red-700 border-red-300', bgColor: 'bg-red-500', label: 'מחלה' },
    'היעדרות': { icon: UserX, color: 'bg-gray-100 text-gray-700 border-gray-300', bgColor: 'bg-gray-500', label: 'היעדרות' }
  };

  const [openPopover, setOpenPopover] = useState(null);

  const setDayStatus = (date, status) => {
    const dateStr = date.toISOString().split('T')[0];
    const existingLog = getLogForDate(date);
    
    if (existingLog) {
      if (status === null) {
        // מחיקת הרשומה - נשאיר ריק
        updateLogMutation.mutate({
          id: existingLog.id,
          data: { status: 'היעדרות' }
        });
      } else {
        updateLogMutation.mutate({
          id: existingLog.id,
          data: { status }
        });
      }
    } else if (status) {
      createLogMutation.mutate({
        driver_id: driver.id,
        driver_name: driver.name,
        date: dateStr,
        status
      });
    }
    setOpenPopover(null);
  };

  const monthStats = {
    worked: workLogs.filter(l => 
      l.status === 'עבד' && 
      new Date(l.date).getMonth() === selectedMonth.getMonth() &&
      new Date(l.date).getFullYear() === selectedMonth.getFullYear()
    ).length,
    vacation: workLogs.filter(l => 
      l.status === 'חופש' && 
      new Date(l.date).getMonth() === selectedMonth.getMonth() &&
      new Date(l.date).getFullYear() === selectedMonth.getFullYear()
    ).length,
    sick: workLogs.filter(l => 
      l.status === 'מחלה' && 
      new Date(l.date).getMonth() === selectedMonth.getMonth() &&
      new Date(l.date).getFullYear() === selectedMonth.getFullYear()
    ).length
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            יומן עבודה - {driver.name}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => changeMonth(-1)}>
              ←
            </Button>
            <span className="text-sm font-medium px-3 py-1">
              {selectedMonth.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' })}
            </span>
            <Button variant="outline" size="sm" onClick={() => changeMonth(1)}>
              →
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-green-50 p-3 rounded-lg text-center">
            <p className="text-2xl font-bold text-green-700">{monthStats.worked}</p>
            <p className="text-xs text-green-600">ימי עבודה</p>
          </div>
          <div className="bg-blue-50 p-3 rounded-lg text-center">
            <p className="text-2xl font-bold text-blue-700">{monthStats.vacation}</p>
            <p className="text-xs text-blue-600">ימי חופש</p>
          </div>
          <div className="bg-red-50 p-3 rounded-lg text-center">
            <p className="text-2xl font-bold text-red-700">{monthStats.sick}</p>
            <p className="text-xs text-red-600">ימי מחלה</p>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-2 text-xs">
          {Object.entries(statusConfig).map(([status, config]) => {
            const Icon = config.icon;
            return (
              <div key={status} className="flex items-center gap-1">
                <Icon className="w-3 h-3" />
                <span>{config.label}</span>
              </div>
            );
          })}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-2">
          {['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map(day => (
            <div key={day} className="text-center text-xs font-semibold text-gray-500 p-2">
              {day}
            </div>
          ))}
          
          {days.map((date, idx) => {
            const log = getLogForDate(date);
            const config = log ? statusConfig[log.status] : null;
            const Icon = config?.icon;
            const isToday = date.toDateString() === new Date().toDateString();
            const dateKey = date.toISOString().split('T')[0];
            
            return (
              <Popover key={idx} open={openPopover === dateKey} onOpenChange={(open) => setOpenPopover(open ? dateKey : null)}>
                <PopoverTrigger asChild>
                  <button
                    className={`
                      aspect-square p-2 rounded-lg border-2 transition-all relative
                      ${config ? config.color : 'bg-white border-gray-200 hover:border-gray-300'}
                      ${isToday ? 'ring-2 ring-blue-500' : ''}
                    `}
                  >
                    <div className="text-sm font-medium">
                      {date.getDate()}
                    </div>
                    {Icon && (
                      <Icon className="w-3 h-3 absolute bottom-1 right-1" />
                    )}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-48 p-2" align="center">
                  <div className="space-y-1">
                    <p className="text-xs text-gray-500 text-center mb-2 font-medium">
                      {date.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'short' })}
                    </p>
                    {Object.entries(statusConfig).map(([status, cfg]) => {
                      const StatusIcon = cfg.icon;
                      const isSelected = log?.status === status;
                      return (
                        <button
                          key={status}
                          onClick={() => setDayStatus(date, status)}
                          className={`
                            w-full flex items-center gap-2 px-3 py-2 rounded-lg transition-all text-sm
                            ${isSelected 
                              ? `${cfg.bgColor} text-white font-medium` 
                              : 'hover:bg-gray-100'
                            }
                          `}
                        >
                          <StatusIcon className="w-4 h-4" />
                          <span>{cfg.label}</span>
                          {isSelected && <CheckCircle className="w-4 h-4 mr-auto" />}
                        </button>
                      );
                    })}
                  </div>
                </PopoverContent>
              </Popover>
            );
          })}
        </div>

        <p className="text-xs text-gray-500 text-center">
          לחץ על יום כדי לבחור סטטוס
        </p>
      </CardContent>
    </Card>
  );
}