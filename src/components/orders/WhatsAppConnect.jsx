import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, Smartphone, QrCode } from 'lucide-react';

export default function WhatsAppConnect({ onClose }) {
  const [whatsappUrl, setWhatsappUrl] = useState('');

  useEffect(() => {
    const url = base44.agents.getWhatsAppConnectURL('order_intake');
    setWhatsappUrl(url);
  }, []);

  const qrCodeUrl = whatsappUrl 
    ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(whatsappUrl)}`
    : '';

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-green-600" />
            חיבור ווטסאפ לקליטת הזמנות
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          <div className="bg-green-50 p-4 rounded-lg">
            <p className="text-sm text-green-900 font-medium mb-2">
              📱 כיצד לחבר את הווטסאפ למספר +972505466116:
            </p>
            <ol className="text-sm text-green-800 space-y-2 mr-4">
              <li>1. פתח WhatsApp במספר +972505466116 במכשיר הנייד</li>
              <li>2. לחץ על תפריט (⋮) → מכשירים מקושרים</li>
              <li>3. לחץ על "קשר מכשיר"</li>
              <li>4. סרוק את ה-QR קוד למטה</li>
            </ol>
          </div>

          {qrCodeUrl && (
            <div className="flex flex-col items-center gap-4 p-6 bg-white border-2 border-dashed border-gray-300 rounded-lg">
              <img 
                src={qrCodeUrl} 
                alt="WhatsApp QR Code" 
                className="w-64 h-64"
              />
              <p className="text-sm text-gray-600 text-center">
                סרוק את הקוד עם המצלמה של WhatsApp
              </p>
            </div>
          )}

          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-900">
              <strong>לאחר החיבור:</strong> כל סניף ששולח הודעה למספר הזה יקבל מענה אוטומטי מהאגנט, וההזמנות ייכנסו ישירות למערכת! 🚀
            </p>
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