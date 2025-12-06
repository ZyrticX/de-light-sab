import React, { useState, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ChevronDown, ChevronUp, Package, Store, Search, X, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export default function BulkOrderModal({ onClose }) {
  const [step, setStep] = useState(1); // 1 = בחירת סניפים, 2 = מילוי הזמנות
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [expandedCustomers, setExpandedCustomers] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [orders, setOrders] = useState([]);
  const [lastDate, setLastDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  const queryClient = useQueryClient();

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
  });

  const { data: existingOrders = [] } = useQuery({
    queryKey: ['orders', selectedDate],
    queryFn: () => base44.entities.Order.filter({ order_date: selectedDate }),
  });

  const existingOrdersMap = useMemo(() => {
    const map = {};
    existingOrders.forEach(o => {
      if (o.branch_id) map[o.branch_id] = o;
    });
    return map;
  }, [existingOrders]);

  // סינון לקוחות לפי חיפוש
  const filteredCustomers = useMemo(() => {
    if (!searchQuery) return customers;
    const query = searchQuery.toLowerCase();
    return customers.filter(c => 
      c.name?.toLowerCase().includes(query) ||
      c.branches?.some(b => 
        b.branch_name?.toLowerCase().includes(query) ||
        b.city?.toLowerCase().includes(query)
      )
    );
  }, [customers, searchQuery]);

  const toggleCustomerExpand = (customerId) => {
    setExpandedCustomers(prev => ({
      ...prev,
      [customerId]: !prev[customerId]
    }));
  };

  const toggleBranchSelection = (customer, branch, branchIndex) => {
    const branchKey = `${customer.id}_${branchIndex}`;
    const isSelected = selectedBranches.some(b => b.key === branchKey);
    
    if (isSelected) {
      setSelectedBranches(prev => prev.filter(b => b.key !== branchKey));
    } else {
      setSelectedBranches(prev => [...prev, {
        key: branchKey,
        customer_id: customer.id,
        customer_name: customer.name,
        branch_index: branchIndex,
        branch_name: branch.branch_name,
        branch_address: branch.address,
        branch_city: branch.city
      }]);
    }
  };

  const toggleAllBranches = (customer) => {
    const allSelected = customer.branches?.every((_, idx) => 
      selectedBranches.some(b => b.key === `${customer.id}_${idx}`)
    );

    if (allSelected) {
      // הסר את כל הסניפים של הלקוח
      setSelectedBranches(prev => 
        prev.filter(b => b.customer_id !== customer.id)
      );
    } else {
      // הוסף את כל הסניפים של הלקוח
      const newBranches = customer.branches?.map((branch, idx) => ({
        key: `${customer.id}_${idx}`,
        customer_id: customer.id,
        customer_name: customer.name,
        branch_index: idx,
        branch_name: branch.branch_name,
        branch_address: branch.address,
        branch_city: branch.city
      })) || [];
      
      setSelectedBranches(prev => {
        const filtered = prev.filter(b => b.customer_id !== customer.id);
        return [...filtered, ...newBranches];
      });
    }
  };

  const proceedToOrders = () => {
    if (selectedBranches.length === 0) {
      toast.error('יש לבחור לפחות סניף אחד');
      return;
    }

    // יצירת הזמנות ריקות לכל סניף שנבחר
    const newOrders = selectedBranches.map(branch => ({
      key: branch.key,
      customer_id: branch.customer_id,
      customer_name: branch.customer_name,
      branch_id: branch.key,
      branch_name: branch.branch_name,
      branch_address: branch.branch_address,
      branch_city: branch.branch_city,
      order_date: selectedDate,
      delivery_date: lastDate,
      items: [],
      boxes_ordered: 0,
      box_weight: '3',
      total_amount: 0,
      status: 'חדשה',
      notes: ''
    }));

    setOrders(newOrders);
    setStep(2);
  };

  const updateOrder = (index, field, value) => {
    setOrders(prev => {
      const newOrders = [...prev];
      newOrders[index] = { ...newOrders[index], [field]: value };
      
      // אם שינינו תאריך משלוח, עדכן את lastDate
      if (field === 'delivery_date') {
        setLastDate(value);
        // עדכן גם את כל ההזמנות הבאות שעדיין לא מולאו
        for (let i = index + 1; i < newOrders.length; i++) {
          if (!newOrders[i].boxes_ordered || newOrders[i].boxes_ordered === 0) {
            newOrders[i] = { ...newOrders[i], delivery_date: value };
          }
        }
      }
      
      return newOrders;
    });
  };

  const removeOrder = (index) => {
    setOrders(prev => prev.filter((_, i) => i !== index));
  };

  const addItemToOrder = (orderIndex) => {
    setOrders(prev => {
      const newOrders = [...prev];
      newOrders[orderIndex].items = [
        ...(newOrders[orderIndex].items || []),
        { product_id: '', product_name: '', quantity: 0, unit: 'קג', price: 0, total: 0 }
      ];
      return newOrders;
    });
  };

  const updateOrderItem = (orderIndex, itemIndex, field, value) => {
    setOrders(prev => {
      const newOrders = [...prev];
      const items = [...(newOrders[orderIndex].items || [])];
      items[itemIndex][field] = value;
      
      if (field === 'product_id') {
        const product = products.find(p => p.id === value);
        if (product) {
          items[itemIndex].product_name = product.name;
          items[itemIndex].unit = product.unit;
          items[itemIndex].price = product.price_per_unit;
          items[itemIndex].total = (items[itemIndex].quantity || 0) * product.price_per_unit;
        }
      }
      
      if (field === 'quantity' || field === 'price') {
        items[itemIndex].total = (items[itemIndex].quantity || 0) * (items[itemIndex].price || 0);
      }
      
      const totalAmount = items.reduce((sum, item) => sum + (item.total || 0), 0);
      const totalBoxes = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
      newOrders[orderIndex].items = items;
      newOrders[orderIndex].total_amount = totalAmount;
      newOrders[orderIndex].boxes_ordered = totalBoxes;
      return newOrders;
    });
  };

  const removeOrderItem = (orderIndex, itemIndex) => {
    setOrders(prev => {
      const newOrders = [...prev];
      const items = (newOrders[orderIndex].items || []).filter((_, i) => i !== itemIndex);
      const totalAmount = items.reduce((sum, item) => sum + (item.total || 0), 0);
      const totalBoxes = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
      newOrders[orderIndex].items = items;
      newOrders[orderIndex].total_amount = totalAmount;
      newOrders[orderIndex].boxes_ordered = totalBoxes;
      return newOrders;
    });
  };

  const bulkCreateMutation = useMutation({
    mutationFn: async (ordersData) => {
      // סינון הזמנות עם כמות > 0
      const validOrders = ordersData.filter(o => o.boxes_ordered > 0);
      if (validOrders.length === 0) {
        throw new Error('אין הזמנות עם כמות לשמירה');
      }
      
      return base44.entities.Order.bulkCreate(validOrders.map(o => ({
      customer_id: o.customer_id,
      customer_name: o.customer_name,
      branch_id: o.branch_id,
      branch_name: o.branch_name,
      branch_address: o.branch_address,
      branch_city: o.branch_city,
      order_date: o.order_date,
      delivery_date: o.delivery_date,
      items: o.items || [],
      boxes_ordered: o.boxes_ordered,
      box_weight: o.box_weight,
      total_amount: o.total_amount,
      status: o.status,
      notes: o.notes
      })));
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success(`${data.length} הזמנות נוצרו בהצלחה!`);
      onClose();
    },
    onError: (error) => {
      toast.error('שגיאה: ' + error.message);
    }
  });

  const validOrdersCount = orders.filter(o => o.boxes_ordered > 0).length;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-5 h-5 text-green-600" />
            {step === 1 ? 'בחירת סניפים להזמנה' : `הזנת הזמנות (${validOrdersCount}/${orders.length})`}
          </DialogTitle>
        </DialogHeader>

        {step === 1 ? (
          // שלב 1: בחירת סניפים
          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="flex gap-4 mb-4">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="חיפוש רשת או סניף..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pr-10"
                />
              </div>
              <div className="w-48">
                <div className="relative">
                  <Input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="pl-8" // לפנות מקום לאייקון אם הייתי שם
                  />
                  <Label className="absolute -top-2 right-2 bg-white px-1 text-xs text-gray-500">
                    תאריך הזמנה
                  </Label>
                </div>
              </div>
            </div>

            {existingOrders.length > 0 && (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 mb-4 flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-orange-200 pb-2">
                  <div className="flex items-center gap-2 text-orange-800">
                    <Package className="w-4 h-4" />
                    <span className="text-sm font-medium">
                      סה״כ הוזמן לתאריך {new Date(selectedDate).toLocaleDateString('he-IL')}:
                    </span>
                  </div>
                  <span className="text-lg font-bold text-orange-900">
                    {existingOrders.reduce((sum, o) => sum + (o.boxes_ordered || 0), 0).toLocaleString()} קרטונים
                  </span>
                </div>
                
                <div className="flex flex-wrap gap-2">
                   {Object.entries(existingOrders.reduce((acc, o) => {
                      const name = o.customer_name || 'אחר';
                      acc[name] = (acc[name] || 0) + (o.boxes_ordered || 0);
                      return acc;
                   }, {})).sort((a, b) => b[1] - a[1]).map(([name, count]) => (
                      <div key={name} className="bg-white/60 border border-orange-100 px-2 py-1 rounded text-xs flex items-center gap-2 shadow-sm">
                        <span className="text-orange-800 font-medium">{name}:</span>
                        <span className="font-bold text-orange-900">{count}</span>
                      </div>
                   ))}
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredCustomers.map(customer => {
                const isExpanded = expandedCustomers[customer.id];
                const branchCount = customer.branches?.length || 0;
                const selectedCount = customer.branches?.filter((_, idx) => 
                  selectedBranches.some(b => b.key === `${customer.id}_${idx}`)
                ).length || 0;
                const allSelected = branchCount > 0 && selectedCount === branchCount;

                return (
                  <Card key={customer.id} className="overflow-hidden">
                    <div 
                      className="p-3 flex items-center justify-between cursor-pointer hover:bg-gray-50"
                      onClick={() => toggleCustomerExpand(customer.id)}
                    >
                      <div className="flex items-center gap-3">
                        <Checkbox
                          checked={allSelected}
                          onCheckedChange={(e) => {
                            e.stopPropagation?.();
                            toggleAllBranches(customer);
                          }}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <Store className="w-5 h-5 text-blue-600" />
                        <div>
                          <span className="font-semibold">{customer.name}</span>
                          <span className="text-sm text-gray-500 mr-2">
                            ({selectedCount}/{branchCount} סניפים)
                          </span>
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )}
                    </div>

                    {isExpanded && customer.branches && (
                      <div className="border-t bg-gray-50 p-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                        {customer.branches.map((branch, idx) => {
                          const branchKey = `${customer.id}_${idx}`;
                          const isSelected = selectedBranches.some(b => b.key === branchKey);

                          // מצא את ההזמנה של הסניף הזה אם קיימת (בשלב 2 - הזמנות חדשות)
                          const newOrderForBranch = orders.find(o => o.key === branchKey);
                          const hasNewOrder = newOrderForBranch && newOrderForBranch.boxes_ordered > 0;
                          
                          // בדיקה אם קיימת הזמנה במערכת מהיום
                          const existingOrder = existingOrdersMap[branchKey];

                          return (
                            <div
                              key={idx}
                              className={`p-2 rounded-lg border cursor-pointer transition-all ${
                                isSelected 
                                  ? 'bg-green-50 border-green-300' 
                                  : existingOrder 
                                    ? 'bg-orange-50 border-orange-200 hover:border-orange-300'
                                    : 'bg-white border-gray-200 hover:border-gray-300'
                              }`}
                              onClick={() => toggleBranchSelection(customer, branch, idx)}
                            >
                              <div className="flex items-center gap-2">
                                <Checkbox checked={isSelected} />
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <p className="font-medium text-sm truncate">{branch.branch_name}</p>
                                      <p className="text-xs text-gray-500 truncate">{branch.city} - {branch.address}</p>
                                    </div>
                                    {existingOrder && (
                                      <span className="bg-orange-100 text-orange-800 text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap mr-2" title="קיימת הזמנה להיום">
                                        הוזמן: {existingOrder.boxes_ordered}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {hasNewOrder && (
                                  <span className="bg-green-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                                    {newOrderForBranch.boxes_ordered}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>

            <div className="pt-4 border-t mt-4 flex justify-between items-center">
              <span className="text-sm text-gray-600">
                נבחרו {selectedBranches.length} סניפים
              </span>
              <div className="flex gap-2">
                <Button variant="outline" onClick={onClose}>ביטול</Button>
                <Button 
                  onClick={proceedToOrders}
                  className="bg-green-600 hover:bg-green-700"
                  disabled={selectedBranches.length === 0}
                >
                  המשך להזנת הזמנות
                </Button>
              </div>
            </div>
          </div>
        ) : (
          // שלב 2: הזנת הזמנות
          <div className="flex-1 overflow-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {orders.map((order, index) => (
                <Card key={order.key} className="overflow-hidden">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h4 className="font-bold text-lg">{order.customer_name}</h4>
                        <p className="text-sm text-gray-600 font-medium">{order.branch_name}</p>
                        <p className="text-xs text-gray-500">{order.branch_address}, {order.branch_city}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeOrder(index)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                      <div className="space-y-1">
                        <Label className="text-xs">תאריך משלוח</Label>
                        <Input
                          type="date"
                          value={order.delivery_date}
                          onChange={(e) => updateOrder(index, 'delivery_date', e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">סה״כ קרטונים (אוטומטי)</Label>
                        <Input
                          type="number"
                          value={order.boxes_ordered || 0}
                          disabled
                          className="bg-gray-100 font-bold text-green-700"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">משקל קרטון</Label>
                        <Select
                          value={order.box_weight}
                          onValueChange={(value) => updateOrder(index, 'box_weight', value)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="3">3 ק״ג</SelectItem>
                            <SelectItem value="4">4 ק״ג</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">הערות</Label>
                        <Input
                          value={order.notes}
                          onChange={(e) => updateOrder(index, 'notes', e.target.value)}
                          placeholder="הערות..."
                        />
                      </div>
                    </div>

                    {/* פריטים בהזמנה */}
                    <div className="border-t pt-3 space-y-2">
                      <div className="flex justify-between items-center">
                        <Label className="text-xs font-semibold">פריטים</Label>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => addItemToOrder(index)}
                          className="h-7 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        >
                          <Plus className="w-3 h-3 ml-1" />
                          הוסף מוצר
                        </Button>
                      </div>

                      {order.items?.map((item, itemIdx) => (
                        <div key={itemIdx} className="grid grid-cols-12 gap-1 items-end bg-white p-2 rounded border">
                          <div className="col-span-4">
                            <Select
                              value={item.product_id}
                              onValueChange={(value) => updateOrderItem(index, itemIdx, 'product_id', value)}
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue placeholder="מוצר" />
                              </SelectTrigger>
                              <SelectContent>
                                {products.map(p => (
                                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="col-span-2">
                            <Input
                              type="number"
                              min="0"
                              step="0.1"
                              className="h-8 text-xs"
                              placeholder="כמות"
                              value={item.quantity}
                              onChange={(e) => updateOrderItem(index, itemIdx, 'quantity', parseFloat(e.target.value) || 0)}
                            />
                          </div>
                          <div className="col-span-2">
                            <Input className="h-8 text-xs bg-gray-50" value={item.unit} disabled />
                          </div>
                          <div className="col-span-2">
                            <Input
                              type="number"
                              min="0"
                              step="0.1"
                              className="h-8 text-xs"
                              placeholder="מחיר"
                              value={item.price}
                              onChange={(e) => updateOrderItem(index, itemIdx, 'price', parseFloat(e.target.value) || 0)}
                            />
                          </div>
                          <div className="col-span-1 text-center text-xs font-bold">
                            ₪{item.total?.toFixed(0) || '0'}
                          </div>
                          <div className="col-span-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                              onClick={() => removeOrderItem(index, itemIdx)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))}

                      {order.items?.length > 0 && (
                        <div className="flex justify-end pt-2 border-t">
                          <div className="text-left">
                            <div className="text-xs text-gray-500">סה״כ:</div>
                            <div className="text-lg font-bold text-green-600">₪{order.total_amount?.toFixed(2) || '0.00'}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="pt-4 border-t mt-4 flex justify-between items-center">
              <div className="flex items-center gap-4">
                <Button variant="outline" onClick={() => setStep(1)}>
                  חזרה לבחירת סניפים
                </Button>
                <span className="text-sm text-gray-600">
                  {validOrdersCount} הזמנות עם כמות
                </span>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={onClose}>ביטול</Button>
                <Button 
                  onClick={() => bulkCreateMutation.mutate(orders)}
                  className="bg-green-600 hover:bg-green-700"
                  disabled={validOrdersCount === 0 || bulkCreateMutation.isPending}
                >
                  {bulkCreateMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin ml-2" />
                  ) : null}
                  שמור {validOrdersCount} הזמנות
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}