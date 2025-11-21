import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';

// פונקציית מיון זהה לשרת
const REGION_ORDER = ["דרום","שפלה","מרכז","גוש דן","פתח תקווה","שרון","צפון","לא ידוע"];
const regionIndex = r => {
  const i = REGION_ORDER.indexOf(r?.trim());
  return i >= 0 ? i : REGION_ORDER.length - 1;
};
const sortBranches = arr => {
  return [...arr].sort((a, b) => {
    const rA = regionIndex(a.region);
    const rB = regionIndex(b.region);
    if (rA !== rB) return rA - rB;
    return (a.city || "").localeCompare(b.city || "");
  });
};

export default function DynamicOptimizeButton() {
  const [open, setOpen] = useState(false);
  const [driverId, setDriverId] = useState('');
  const [originLocation, setOriginLocation] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [result, setResult] = useState(null);

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list()
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list()
  });

  const allBranches = customers.flatMap(c =>
    (c.branches || []).map((b, idx) => ({
      id: `${c.id}_${idx}`,
      customer_name: c.name,
      branch_name: b.branch_name,
      address: b.address,
      city: b.city,
      region: b.region || c.region || "לא ידוע"
    }))
  );

  const toggleBranch = (id) => {
    setSelectedBranches(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const optimize = useMutation({
    mutationFn: (payload) => base44.functions.invoke("dynamicRouteOptimizer", payload),
    onSuccess: (res) => {
      if (res.data.success) {
        setResult(res.data.summary);
        toast.success("מסלול אופטימלי מוכן ✨");
      } else {
        toast.error(res.data.error || "שגיאה");
      }
    },
    onError: () => toast.error("שגיאה בפניה לשרת")
  });

  const handleOptimize = () => {
    if (!driverId) return toast.error("בחר נהג");
    if (selectedBranches.length < 2) return toast.error("בחר לפחות 2 סניפים");

    let list = allBranches.filter(b => selectedBranches.includes(b.id));

    // מיון לפי אזורים
    list = sortBranches(list);

    optimize.mutate({
      driver_id: driverId,
      origin_location: originLocation || undefined,
      selected_date: selectedDate,
      selected_branches: list
    });
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>אופטמז מסלול</Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>אופטימיזציה למסלול</DialogTitle>
          </DialogHeader>

          {!result ? (
            <div>
              <Label>נהג</Label>
              <Select value={driverId} onValueChange={setDriverId}>
                <SelectTrigger><SelectValue placeholder="בחר נהג" /></SelectTrigger>
                <SelectContent>
                  {drivers.map(d => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Label>נקודת התחלה</Label>
              <Input value={originLocation} onChange={e => setOriginLocation(e.target.value)} />

              <Label>תאריך</Label>
              <Input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />

              <Label>בחר סניפים</Label>
              {allBranches.map(b => (
                <div key={b.id} onClick={() => toggleBranch(b.id)}>
                  <Checkbox checked={selectedBranches.includes(b.id)} />
                  <span>{b.customer_name} - {b.branch_name} ({b.city})</span>
                </div>
              ))}

              <Button onClick={handleOptimize}>אופטמז</Button>
            </div>
          ) : (
            <div>
              <h3>סיכום מסלול:</h3>
              <p>מרחק: {result.total_distance_km} ק״מ</p>
              <p>משך: {result.total_duration_minutes} דקות</p>

              <div>
                {result.optimized_order.map((s, i) => (
                  <div key={i}>{i + 1}. {s}</div>
                ))}
              </div>

              <Button onClick={() => { setResult(null); setOpen(false); }}>סגור</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
