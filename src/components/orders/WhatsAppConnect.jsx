import React from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, Smartphone, CheckCircle, Link2 } from 'lucide-react';

export default function WhatsAppConnect({ onClose }) {
  const handleConnect = () => {
    const url = base44.agents.getWhatsAppConnectURL('order_intake');
    window.open(url, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-3xl max-h-[85vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b sticky top-0 bg-white z-10">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Smartphone className="w-5 h-5 text-green-600" />
            חיבור ווטסאפ לקליטת הזמנות
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-yellow-50 p-3 rounded-lg border-2 border-yellow-200">
              <div className="flex items-center gap-2 mb-2">
                <Link2 className="w-5 h-5 text-yellow-600" />
                <p className="font-bold text-yellow-700 text-sm">
                  ⚠️ שלב ראשון: חבר למערכת
                </p>
              </div>
              <p className="text-xs text-yellow-800 mb-3">
                חבר את מספר הווטסאפ למערכת פעם אחת
              </p>
              <Button
                onClick={handleConnect}
                className="w-full bg-yellow-600 hover:bg-yellow-700"
                size="sm"
              >
                <Link2 className="w-4 h-4 ml-2" />
                חבר מספר
              </Button>
            </div>

            <div className="bg-blue-50 p-3 rounded-lg">
              <p className="text-xs text-blue-900 font-medium mb-2">
                📱 מספר לקליטת הזמנות:
              </p>
              <div className="bg-white p-3 rounded-lg border-2 border-blue-200 text-center">
                <p className="text-2xl font-bold text-blue-700 direction-ltr">
                  0505466116
                </p>
              </div>
            </div>
          </div>

          <div className="bg-green-50 p-3 rounded-lg border-2 border-green-200">
            <p className="text-sm text-green-900 font-medium mb-2">
              ✅ איך הסניפים שולחים הזמנות:
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-green-800 mb-2">
                  פשוט לשלוח הודעה למספר:
                </p>
                <div className="bg-white p-2 rounded border text-xs font-mono">
                  <p>אני רוצה להזמין</p>
                  <p>20 קרטונים</p>
                  <p>3 קילו</p>
                  <p>למחר</p>
                </div>
              </div>
              <div className="flex items-center">
                <p className="text-green-700 font-medium text-xs">
                  🚀 והאגנט יזהה אוטומטית ויצור הזמנה במערכת!
                </p>
              </div>
            </div>
          </div>

          <Button
            onClick={onClose}
            className="w-full"
            variant="outline"
          >
            סגור
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}