import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Bell, X, ShoppingCart, Truck } from 'lucide-react';
import { createPageUrl } from '../../utils';
import { Link } from 'react-router-dom';

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);

  const { data: recentOrders = [] } = useQuery({
    queryKey: ['recent-orders'],
    queryFn: () => base44.entities.Order.list('-created_date', 10),
    refetchInterval: 10000, // רענון כל 10 שניות
  });

  // הזמנות חדשות מהיום האחרון
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  
  const newOrders = recentOrders.filter(order => {
    const orderDate = new Date(order.created_date);
    return orderDate > yesterday;
  });

  const unreadCount = newOrders.length;

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center bg-red-500">
            {unreadCount}
          </Badge>
        )}
      </Button>

      {isOpen && (
        <>
          <div 
            className="fixed inset-0 z-40" 
            onClick={() => setIsOpen(false)}
          />
          <Card className="absolute left-0 mt-2 w-80 max-h-96 overflow-y-auto z-50 shadow-xl">
            <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
              <CardTitle className="text-base">התראות</CardTitle>
              <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)}>
                <X className="w-4 h-4" />
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {newOrders.length === 0 ? (
                <div className="p-6 text-center text-gray-500">
                  <Bell className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                  <p className="text-sm">אין התראות חדשות</p>
                </div>
              ) : (
                <div className="divide-y">
                  {newOrders.map(order => (
                    <Link
                      key={order.id}
                      to={createPageUrl('Orders')}
                      onClick={() => setIsOpen(false)}
                      className="block p-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className="bg-green-100 p-2 rounded-lg">
                          <ShoppingCart className="w-4 h-4 text-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">הזמנה חדשה</p>
                          <p className="text-sm text-gray-600 truncate">
                            {order.customer_name} - {order.branch_name}
                          </p>
                          <p className="text-xs text-gray-400 mt-1">
                            {order.boxes_ordered} קרטונים
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}