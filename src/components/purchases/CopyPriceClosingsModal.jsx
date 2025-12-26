import { useState, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Copy, Calendar, DollarSign, Loader2, Package } from 'lucide-react';
import { toast } from 'sonner';

export default function CopyPriceClosingsModal({ 
  isOpen, 
  onClose, 
  sourceClosings = [], // Array of price closings to copy
  sourceSupplierName = '' 
}) {
  const [targetSupplier, setTargetSupplier] = useState('');
  const [isNewSupplier, setIsNewSupplier] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState('');
  const [keepOriginalDates, setKeepOriginalDates] = useState(true);
  const [newFromDate, setNewFromDate] = useState(new Date().toISOString().split('T')[0]);
  const [newToDate, setNewToDate] = useState('');
  const [selectedProducts, setSelectedProducts] = useState(
    sourceClosings.reduce((acc, pc) => ({ ...acc, [pc.id]: true }), {})
  );
  const [priceAdjustments, setPriceAdjustments] = useState(
    sourceClosings.reduce((acc, pc) => ({ 
      ...acc, 
      [pc.id]: { 
        price_per_unit: pc.price_per_unit || 0, 
        price_per_box: pc.price_per_box || 0 
      } 
    }), {})
  );

  const queryClient = useQueryClient();

  // Fetch existing price closings to get list of suppliers
  const { data: allClosings = [] } = useQuery({
    queryKey: ['price-closings'],
    queryFn: () => base44.entities.PriceClosing.list(),
  });

  // Get unique suppliers
  const existingSuppliers = useMemo(() => {
    return [...new Set(allClosings.map(c => c.supplier_name).filter(Boolean))]
      .filter(s => s !== sourceSupplierName)
      .sort();
  }, [allClosings, sourceSupplierName]);

  const createMutation = useMutation({
    mutationFn: async (closingsToCreate) => {
      const results = [];
      for (const closing of closingsToCreate) {
        const result = await base44.entities.PriceClosing.create(closing);
        results.push(result);
      }
      return results;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['price-closings'] });
      toast.success(`${data.length} סגירות מחיר הועתקו בהצלחה!`);
      onClose();
    },
    onError: (error) => {
      toast.error('שגיאה בהעתקה: ' + error.message);
    }
  });

  const handleCopy = () => {
    const finalSupplier = isNewSupplier ? newSupplierName : targetSupplier;
    
    if (!finalSupplier) {
      toast.error('יש לבחור או להזין שם ספק');
      return;
    }

    const selectedClosings = sourceClosings.filter(pc => selectedProducts[pc.id]);
    
    if (selectedClosings.length === 0) {
      toast.error('יש לבחור לפחות מוצר אחד להעתקה');
      return;
    }

    if (!keepOriginalDates && (!newFromDate || !newToDate)) {
      toast.error('יש להזין תאריכי התחלה וסיום');
      return;
    }

    const closingsToCreate = selectedClosings.map(pc => ({
      supplier_name: finalSupplier,
      product_id: pc.product_id,
      product_name: pc.product_name,
      price_per_unit: priceAdjustments[pc.id]?.price_per_unit || pc.price_per_unit,
      price_per_box: priceAdjustments[pc.id]?.price_per_box || pc.price_per_box,
      unit: pc.unit,
      from_date: keepOriginalDates ? pc.from_date : newFromDate,
      to_date: keepOriginalDates ? pc.to_date : newToDate,
      closing_type: pc.closing_type,
      min_quantity: pc.min_quantity,
      max_quantity: pc.max_quantity,
      notes: pc.notes ? `הועתק מ-${sourceSupplierName}: ${pc.notes}` : `הועתק מ-${sourceSupplierName}`
    }));

    createMutation.mutate(closingsToCreate);
  };

  const toggleProduct = (id) => {
    setSelectedProducts(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAllProducts = () => {
    const allSelected = Object.values(selectedProducts).every(v => v);
    const newState = sourceClosings.reduce((acc, pc) => ({ ...acc, [pc.id]: !allSelected }), {});
    setSelectedProducts(newState);
  };

  const updatePrice = (id, field, value) => {
    setPriceAdjustments(prev => ({
      ...prev,
      [id]: { ...prev[id], [field]: parseFloat(value) || 0 }
    }));
  };

  const selectedCount = Object.values(selectedProducts).filter(Boolean).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Copy className="w-5 h-5 text-blue-600" />
            העתקת סגירות מחירים מ-{sourceSupplierName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Target Supplier Selection */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <h4 className="font-semibold flex items-center gap-2">
                <Package className="w-4 h-4" />
                ספק יעד
              </h4>
              
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="newSupplier" 
                  checked={isNewSupplier} 
                  onCheckedChange={setIsNewSupplier} 
                />
                <Label htmlFor="newSupplier" className="cursor-pointer">ספק חדש</Label>
              </div>

              {isNewSupplier ? (
                <Input
                  placeholder="הזן שם ספק חדש"
                  value={newSupplierName}
                  onChange={(e) => setNewSupplierName(e.target.value)}
                />
              ) : (
                <Select value={targetSupplier} onValueChange={setTargetSupplier}>
                  <SelectTrigger>
                    <SelectValue placeholder="בחר ספק קיים" />
                  </SelectTrigger>
                  <SelectContent>
                    {existingSuppliers.map(supplier => (
                      <SelectItem key={supplier} value={supplier}>{supplier}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </CardContent>
          </Card>

          {/* Date Options */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <h4 className="font-semibold flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                תאריכים
              </h4>
              
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="keepDates" 
                  checked={keepOriginalDates} 
                  onCheckedChange={setKeepOriginalDates} 
                />
                <Label htmlFor="keepDates" className="cursor-pointer">שמור תאריכים מקוריים</Label>
              </div>

              {!keepOriginalDates && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">מתאריך</Label>
                    <Input
                      type="date"
                      value={newFromDate}
                      onChange={(e) => setNewFromDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">עד תאריך</Label>
                    <Input
                      type="date"
                      value={newToDate}
                      onChange={(e) => setNewToDate(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Products Selection */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="font-semibold flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  מוצרים להעתקה ({selectedCount}/{sourceClosings.length})
                </h4>
                <Button variant="outline" size="sm" onClick={toggleAllProducts}>
                  {Object.values(selectedProducts).every(v => v) ? 'בטל הכל' : 'בחר הכל'}
                </Button>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {sourceClosings.map(pc => (
                  <div 
                    key={pc.id} 
                    className={`p-3 rounded-lg border transition-colors ${
                      selectedProducts[pc.id] 
                        ? 'bg-blue-50 border-blue-200' 
                        : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox 
                        checked={selectedProducts[pc.id]} 
                        onCheckedChange={() => toggleProduct(pc.id)}
                        className="mt-1"
                      />
                      <div className="flex-1 space-y-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{pc.product_name}</p>
                            <p className="text-xs text-gray-500">
                              {pc.from_date} - {pc.to_date} | {pc.closing_type}
                            </p>
                          </div>
                        </div>
                        
                        {selectedProducts[pc.id] && (
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-xs">מחיר ליחידה ({pc.unit})</Label>
                              <Input
                                type="number"
                                step="0.01"
                                value={priceAdjustments[pc.id]?.price_per_unit || ''}
                                onChange={(e) => updatePrice(pc.id, 'price_per_unit', e.target.value)}
                                className="h-8 text-sm"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">מחיר לקרטון</Label>
                              <Input
                                type="number"
                                step="0.01"
                                value={priceAdjustments[pc.id]?.price_per_box || ''}
                                onChange={(e) => updatePrice(pc.id, 'price_per_box', e.target.value)}
                                className="h-8 text-sm"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button 
              onClick={handleCopy}
              disabled={createMutation.isPending || selectedCount === 0}
              className="flex-1 bg-blue-600 hover:bg-blue-700"
            >
              {createMutation.isPending ? (
                <Loader2 className="w-4 h-4 ml-2 animate-spin" />
              ) : (
                <Copy className="w-4 h-4 ml-2" />
              )}
              העתק {selectedCount} סגירות מחיר
            </Button>
            <Button variant="outline" onClick={onClose}>
              ביטול
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

