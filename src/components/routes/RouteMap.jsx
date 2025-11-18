import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MapPin } from 'lucide-react';

export default function RouteMap({ route }) {
  // Create a simple visual map representation
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-blue-600" />
          מפת המסלול
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="bg-gradient-to-br from-blue-50 to-green-50 rounded-lg p-6 min-h-[300px] flex items-center justify-center">
          <div className="text-center space-y-4">
            <MapPin className="w-16 h-16 text-blue-500 mx-auto" />
            <div>
              <p className="font-medium text-lg">{route.route_name}</p>
              <p className="text-sm text-gray-500 mt-1">
                {route.stops?.length || 0} תחנות • {route.total_distance || 0} ק״מ
              </p>
            </div>
            <div className="flex gap-2 justify-center">
              <a
                href={`https://waze.com/ul?q=${encodeURIComponent(route.stops?.[0]?.address || '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm"
              >
                פתח ב-Waze
              </a>
              <a
                href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(route.stops?.[0]?.address || '')}&destination=${encodeURIComponent(route.stops?.[route.stops?.length - 1]?.address || '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors text-sm"
              >
                פתח ב-Google Maps
              </a>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}