import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, AlertTriangle, Trash2 } from 'lucide-react';
import WastageForm from '../components/wastage/WastageForm';
import { toast } from 'sonner';

export default function Wastage() {
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: wastage = [] } = useQuery({
    queryKey: ['wastage'],
    queryFn: () => base44.entities.Wastage.list('-created_date'),
  });

  const deleteWastageMutation = useMutation({
    mutationFn: (id) => base44.entities.Wastage.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wastage'] });
      toast.success('דיווח הפחת נמחק בהצלחה');
    },
  });

  const totalLoss = wastage.reduce((sum, w) => sum + (w.estimated_loss || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">דיווח פחת</h1>
          <p className="text-red-600 font-semibold mt-1">
            הפסד כולל: ₪{totalLoss.toLocaleString('he-IL')}
          </p>
        </div>
        <Button onClick={() => setShowForm(true)} className="bg-red-600 hover:bg-red-700">
          <Plus className="w-4 h-4 ml-2" />
          דווח פחת
        </Button>
      </div>

      {showForm && <WastageForm onClose={() => setShowForm(false)} />}

      <div className="space-y-3">
        {wastage.map((w) => (
          <Card key={w.id}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="flex gap-3 flex-1">
                  <div className="bg-red-100 p-2 rounded-lg">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">{w.product_name}</h3>
                    <p className="text-xs text-gray-500">
                      {w.quantity} {w.unit} • {w.reason?.replace(/_/g, ' ')} • {w.location}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">{w.report_date}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="text-lg font-bold text-red-600">
                    ₪{(w.estimated_loss || 0).toLocaleString('he-IL')}
                  </p>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (confirm('למחוק את דיווח הפחת?')) {
                        deleteWastageMutation.mutate(w.id);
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
    </div>
  );
}