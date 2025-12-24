import { useState, useMemo } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { Copy, Calendar, Building2 } from 'lucide-react';

export default function CopyPriceClosingsModal({ 
  isOpen, 
  onClose, 
  sourceSupplier, 
  closingsToCopy = [] 
}) {
  const queryClient = useQueryClient();

  // Get list of existing suppliers
  const { data: allClosings = [] } = useQuery({
    queryKey: ['price-closings'],
    queryFn: () => base44.entities.PriceClosing.list('-created_date'),
  });

  const existingSuppliers = useMemo(() => {
    const suppliers = new Set();
    allClosings.forEach(pc => {
      if (pc.supplier_name && pc.supplier_name !== sourceSupplier) {
        suppliers.add(pc.supplier_name);
      }
    });
    return Array.from(suppliers).sort((a, b) => a.localeCompare(b, 'he'));
  }, [allClosings, sourceSupplier]);

  // Form state
  const [targetSupplier, setTargetSupplier] = useState('');
  const [newSupplierName, setNewSupplierName] = useState('');
  const [useOriginalDates, setUseOriginalDates] = useState(true);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedItems, setSelectedItems] = useState(() => {
    return closingsToCopy.reduce((acc, item) => {
      acc[item.id] = { 
        selected: true, 
        price_per_unit: item.price_per_unit || 0,
        price_per_box: item.price_per_box || 0
      };
      return acc;
    }, {});
  });

  // Reset state when modal opens with new data
  useMemo(() => {
    if (isOpen && closingsToCopy.length > 0) {
      setSelectedItems(
        closingsToCopy.reduce((acc, item) => {
          acc[item.id] = { 
            selected: true, 
            price_per_unit: item.price_per_unit || 0,
            price_per_box: item.price_per_box || 0
          };
          return acc;
        }, {})
      );
      // Set default dates from first item
      if (closingsToCopy[0]) {
        setFromDate(closingsToCopy[0].from_date || '');
        setToDate(closingsToCopy[0].to_date || '');
      }
    }
  }, [isOpen, closingsToCopy]);

  const copyMutation = useMutation({
    mutationFn: async (newClosings) => {
      // Create all closings in parallel
      const results = await Promise.all(
        newClosings.map(closing => base44.entities.PriceClosing.create(closing))
      );
      return results;
    },
    onSuccess: (results) => {
      queryClient.invalidateQueries({ queryKey: ['price-closings'] });
      toast.success(`${results.length} סגירות מחיר הועתקו בהצלחה`);
      onClose();
    },
    onError: (error) => {
      toast.error('שגיאה בהעתקה: ' + error.message);
    }
  });

  const handleCopy = () => {
    const finalSupplier = targetSupplier === '__new__' ? newSupplierName : targetSupplier;
    
    if (!finalSupplier?.trim()) {
      toast.error('יש לבחור או להזין שם ספק');
      return;
    }

    const selectedClosings = closingsToCopy.filter(item => selectedItems[item.id]?.selected);
    
    if (selectedClosings.length === 0) {
      toast.error('יש לבחור לפחות מוצר אחד להעתקה');
      return;
    }

    if (!useOriginalDates && (!fromDate || !toDate)) {
      toast.error('יש להזין תאריכים');
      return;
    }

    const newClosings = selectedClosings.map(item => ({
      supplier_name: finalSupplier.trim(),
      product_id: item.product_id,
      product_name: item.product_name,
      price_per_unit: selectedItems[item.id]?.price_per_unit || item.price_per_unit,
      price_per_box: selectedItems[item.id]?.price_per_box || item.price_per_box,
      unit: item.unit,
      closing_type: item.closing_type,
      from_date: useOriginalDates ? item.from_date : fromDate,
      to_date: useOriginalDates ? item.to_date : toDate,
      min_quantity: item.min_quantity,
      max_quantity: item.max_quantity,
      notes: item.notes,
      status: 'פעיל'
    }));

    copyMutation.mutate(newClosings);
  };

  const toggleItem = (itemId) => {
    setSelectedItems(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], selected: !prev[itemId]?.selected }
    }));
  };

  const updateItemPrice = (itemId, field, value) => {
    setSelectedItems(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], [field]: parseFloat(value) || 0 }
    }));
  };

  const selectedCount = Object.values(selectedItems).filter(i => i?.selected).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh]" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Copy className="w-5 h-5" />
            העתקת סגירות מחיר לספק אחר
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Source supplier info */}
          <div className="bg-muted/50 p-3 rounded-lg">
            <p className="text-sm text-muted-foreground">מספק:</p>
            <p className="font-medium flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              {sourceSupplier}
            </p>
          </div>

          {/* Target supplier selection */}
          <div className="space-y-2">
            <Label>ספק יעד</Label>
            <Select value={targetSupplier} onValueChange={setTargetSupplier}>
              <SelectTrigger>
                <SelectValue placeholder="בחר ספק יעד" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__new__">➕ ספק חדש...</SelectItem>
                {existingSuppliers.map(supplier => (
                  <SelectItem key={supplier} value={supplier}>
                    {supplier}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            {targetSupplier === '__new__' && (
              <Input
                placeholder="הזן שם ספק חדש"
                value={newSupplierName}
                onChange={(e) => setNewSupplierName(e.target.value)}
                className="mt-2"
              />
            )}
          </div>

          {/* Date options */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox 
                id="useOriginalDates" 
                checked={useOriginalDates}
                onCheckedChange={setUseOriginalDates}
              />
              <Label htmlFor="useOriginalDates" className="cursor-pointer">
                שמור תאריכים מקוריים
              </Label>
            </div>
            
            {!useOriginalDates && (
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <Label className="text-sm">מתאריך</Label>
                  <Input 
                    type="date" 
                    value={fromDate} 
                    onChange={(e) => setFromDate(e.target.value)} 
                  />
                </div>
                <div>
                  <Label className="text-sm">עד תאריך</Label>
                  <Input 
                    type="date" 
                    value={toDate} 
                    onChange={(e) => setToDate(e.target.value)} 
                  />
                </div>
              </div>
            )}
          </div>

          {/* Products list */}
          <div className="space-y-2">
            <Label>מוצרים להעתקה ({selectedCount}/{closingsToCopy.length})</Label>
            <ScrollArea className="h-[250px] border rounded-lg p-2">
              <div className="space-y-2">
                {closingsToCopy.map(item => (
                  <div 
                    key={item.id} 
                    className={`flex items-center gap-3 p-3 rounded-lg transition-colors ${
                      selectedItems[item.id]?.selected 
                        ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' 
                        : 'bg-muted/30 border border-transparent'
                    }`}
                  >
                    <Checkbox
                      checked={selectedItems[item.id]?.selected}
                      onCheckedChange={() => toggleItem(item.id)}
                    />
                    <div className="flex-1">
                      <p className="font-medium">{item.product_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.unit} | {item.closing_type}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-left">
                        <Label className="text-xs">מחיר ליחידה</Label>
                        <Input
                          type="number"
                          step="0.01"
                          className="w-24 h-8 text-sm"
                          value={selectedItems[item.id]?.price_per_unit || ''}
                          onChange={(e) => updateItemPrice(item.id, 'price_per_unit', e.target.value)}
                          disabled={!selectedItems[item.id]?.selected}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>
            ביטול
          </Button>
          <Button 
            onClick={handleCopy} 
            disabled={copyMutation.isPending || selectedCount === 0}
            className="bg-green-600 hover:bg-green-700"
          >
            {copyMutation.isPending ? 'מעתיק...' : `העתק ${selectedCount} סגירות`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
