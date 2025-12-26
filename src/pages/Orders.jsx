import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, ShoppingCart, Calendar, Truck, Trash2, MessageCircle, Layers, ChevronDown, ChevronUp } from 'lucide-react';
import { format } from 'date-fns';
import { he } from 'date-fns/locale';
import OrderForm from '../components/orders/OrderForm';
import BranchOrderLinks from '../components/orders/BranchOrderLinks';
import WhatsAppConnect from '../components/orders/WhatsAppConnect';
import BulkOrderModal from '../components/orders/BulkOrderModal';
import { toast } from 'sonner';

export default function Orders() {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showLinks, setShowLinks] = useState(false);
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [showBulkOrder, setShowBulkOrder] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [expandedDates, setExpandedDates] = useState({});
  const queryClient = useQueryClient();

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => base44.entities.Order.list('-created_date'),
  });

  const deleteOrderMutation = useMutation({
    mutationFn: (id) => base44.entities.Order.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success('ההזמנה נמחקה בהצלחה');
    },
  });

  const deleteDayMutation = useMutation({
    mutationFn: async (orderIds) => {
      for (const id of orderIds) {
        await base44.entities.Order.delete(id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success('כל ההזמנות ליום נמחקו בהצלחה');
    },
    onError: (error) => {
      toast.error('שגיאה במחיקה: ' + error.message);
    }
  });

  const handleDeleteDay = (date, dateOrders) => {
    if (confirm(`למחוק את כל ${dateOrders.length} ההזמנות מתאריך ${date}?`)) {
      const orderIds = dateOrders.map(o => o.id);
      deleteDayMutation.mutate(orderIds);
    }
  };

  const filteredOrders = orders.filter(o =>
    o.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
    o.order_number?.includes(search) ||
    o.driver_name?.includes(search)
  );

  // קיבוץ הזמנות לפי תאריך
  const groupedOrders = React.useMemo(() => {
    const groups = {};
    filteredOrders.forEach(order => {
      const dateKey = order.order_date;
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(order);
    });
    return Object.entries(groups).sort((a, b) => new Date(b[0]) - new Date(a[0]));
  }, [filteredOrders]);

  const toggleDate = (date) => {
    setExpandedDates(prev => ({
      ...prev,
      [date]: !prev[date]
    }));
  };

  const statusColors = {
    'חדשה': 'bg-blue-100 text-blue-700',
    'בהכנה': 'bg-yellow-100 text-yellow-700',
    'מוכנה_למשלוח': 'bg-purple-100 text-purple-700',
    'בדרך': 'bg-orange-100 text-orange-700',
    'נמסרה': 'bg-green-100 text-green-700',
    'בוטלה': 'bg-red-100 text-red-700',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">ניהול הזמנות</h1>
          <p className="text-gray-500 mt-1">{orders.length} הזמנות במערכת</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            onClick={() => {
              setEditingOrder(null);
              setShowForm(true);
            }}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            <Plus className="w-4 h-4 ml-2" />
            הזמנה חדשה
          </Button>
          <Button
            onClick={() => setShowBulkOrder(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Layers className="w-4 h-4 ml-2" />
            הזמנה מרובה
          </Button>
          <Button
            onClick={() => setShowWhatsApp(true)}
            variant="outline"
            className="border-green-600 text-green-600 hover:bg-green-50"
          >
            <MessageCircle className="w-4 h-4 ml-2" />
            חבר ווטסאפ
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
        <Input
          placeholder="חיפוש הזמנות..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pr-10"
        />
      </div>

      {showForm && (
        <OrderForm
          order={editingOrder}
          onClose={() => {
            setShowForm(false);
            setEditingOrder(null);
          }}
        />
      )}

      {showLinks && (
        <BranchOrderLinks onClose={() => setShowLinks(false)} />
      )}

      {showWhatsApp && (
        <WhatsAppConnect onClose={() => setShowWhatsApp(false)} />
      )}

      {showBulkOrder && (
        <BulkOrderModal onClose={() => setShowBulkOrder(false)} />
      )}

      <div className="space-y-6">
        {groupedOrders.map(([date, dateOrders]) => {
          const dateObj = new Date(date);
          const isExpanded = expandedDates[date];
          
          return (
            <div key={date} className="space-y-2">
              <div 
                className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm cursor-pointer hover:bg-gray-50 border border-gray-100"
                onClick={() => toggleDate(date)}
              >
                <div className="flex items-center gap-4">
                  <div className="bg-blue-50 text-blue-600 rounded-lg p-2 text-center min-w-[60px]">
                    <span className="block text-xl font-bold">{format(dateObj, 'd')}</span>
                    <span className="block text-xs">{format(dateObj, 'MMM', { locale: he })}</span>
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-800">{format(dateObj, 'EEEE', { locale: he })}</h2>
                    <p className="text-sm text-gray-500">{dateOrders.length} הזמנות</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    className="opacity-70 hover:opacity-100"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteDay(date, dateOrders);
                    }}
                    disabled={deleteDayMutation.isPending}
                  >
                    <Trash2 className="w-3 h-3 ml-1" />
                    מחק יום
                  </Button>
                  {isExpanded ? <ChevronUp className="text-gray-400" /> : <ChevronDown className="text-gray-400" />}
                </div>
              </div>

              {isExpanded && (
                <div className="space-y-4 pr-4 animate-fade-in">
                  {dateOrders.map((order) => (
                    <Card key={order.id} className="hover:shadow-lg transition-shadow border-r-4 border-r-green-500">
                      <CardContent className="p-5">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-start gap-4 flex-1 cursor-pointer" onClick={() => {
                            setEditingOrder(order);
                            setShowForm(true);
                          }}>
                            <div className="bg-gradient-to-br from-green-100 to-emerald-100 p-3 rounded-xl">
                              <ShoppingCart className="w-6 h-6 text-green-600" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-start justify-between">
                                <div>
                                  <h3 className="font-bold text-lg text-gray-900">{order.customer_name}</h3>
                                  <p className="text-sm text-gray-600 font-medium">{order.branch_name}</p>
                                  <p className="text-xs text-gray-500">{order.branch_address}, {order.branch_city}</p>
                                </div>
                                <div className="bg-blue-100 text-blue-700 px-3 py-1 rounded-lg text-center">
                                  <p className="text-lg font-bold">{order.boxes_ordered || 0}</p>
                                  <p className="text-xs">קרטונים</p>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2 mt-2">
                                <Badge className={statusColors[order.status]}>
                                  {order.status?.replace(/_/g, ' ')}
                                </Badge>
                                {order.order_number && (
                                  <Badge variant="outline">#{order.order_number}</Badge>
                                )}
                                {order.box_weight && (
                                  <Badge variant="outline">{order.box_weight} ק״ג</Badge>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-4 mt-3 text-sm text-gray-600">
                                <div className="flex items-center gap-1">
                                  <Calendar className="w-4 h-4" />
                                  <span>הזמנה: {order.order_date}</span>
                                </div>
                                {order.delivery_date && (
                                  <div className="flex items-center gap-1">
                                    <Truck className="w-4 h-4 text-green-600" />
                                    <span>משלוח: {order.delivery_date}</span>
                                  </div>
                                )}
                                {order.driver_name && (
                                  <div className="flex items-center gap-1">
                                    <Truck className="w-4 h-4" />
                                    <span>{order.driver_name}</span>
                                  </div>
                                )}
                              </div>
                              {order.notes && (
                                <p className="text-xs text-gray-500 mt-2 bg-yellow-50 p-2 rounded">הערות: {order.notes}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <div className="text-left">
                              <p className="text-2xl font-bold text-green-600">
                                ₪{(order.total_amount || 0).toLocaleString('he-IL')}
                              </p>
                              {order.items && (
                                <p className="text-sm text-gray-500 mt-1">
                                  {order.items.length} פריטים
                                </p>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (confirm('למחוק את ההזמנה?')) {
                                  deleteOrderMutation.mutate(order.id);
                                }
                              }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredOrders.length === 0 && !isLoading && (
        <div className="text-center py-12">
          <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">לא נמצאו הזמנות</p>
        </div>
      )}
    </div>
  );
}