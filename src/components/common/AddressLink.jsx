import React from 'react';
import { MapPin, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AddressLink({ address, city, className = '' }) {
  if (!address) return null;
  
  const fullAddress = city ? `${address}, ${city}` : address;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;
  
  return (
    <a
      href={mapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 hover:underline transition-colors ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <MapPin className="w-3.5 h-3.5" />
      <span>{fullAddress}</span>
      <ExternalLink className="w-3 h-3 opacity-50" />
    </a>
  );
}

export function AddressButton({ address, city, size = 'sm', variant = 'outline' }) {
  if (!address) return null;
  
  const fullAddress = city ? `${address}, ${city}` : address;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;
  
  return (
    <Button
      variant={variant}
      size={size}
      onClick={(e) => {
        e.stopPropagation();
        window.open(mapsUrl, '_blank');
      }}
      className="gap-2"
    >
      <MapPin className="w-4 h-4" />
      פתח במפות
    </Button>
  );
}