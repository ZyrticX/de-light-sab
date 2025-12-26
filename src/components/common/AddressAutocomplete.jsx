import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin, Loader2, CheckCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function AddressAutocomplete({ 
  value, 
  onChange, 
  onCoordinatesChange,
  placeholder = "הקלד כתובת...",
  showCoordinateStatus = false
}) {
  const [inputValue, setInputValue] = useState(value || '');
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingCoords, setIsFetchingCoords] = useState(false);
  const [hasCoordinates, setHasCoordinates] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    setInputValue(value || '');
  }, [value]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchAddresses = async (query) => {
    if (!query || query.length < 2) {
      setSuggestions([]);
      return;
    }

    setIsLoading(true);
    try {
      const response = await base44.functions.invoke('addressAutocomplete', {
        query: query
      });
      
      if (response.data?.suggestions) {
        setSuggestions(response.data.suggestions);
      } else {
        setSuggestions([]);
      }
    } catch (error) {
      console.error('Address autocomplete error:', error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCoordinates = async (placeId) => {
    setIsFetchingCoords(true);
    try {
      const response = await base44.functions.invoke('addressAutocomplete', {
        place_id: placeId,
        fetchCoordinates: true
      });
      
      if (response.data?.success && response.data?.coordinates) {
        setHasCoordinates(true);
        return response.data.coordinates;
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch coordinates:', error);
      return null;
    } finally {
      setIsFetchingCoords(false);
    }
  };

  const handleInputChange = (e) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    setShowSuggestions(true);
    setHasCoordinates(false);

    // Debounce the search
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      searchAddresses(newValue);
    }, 300);
  };

  const handleSelectSuggestion = async (suggestion) => {
    setInputValue(suggestion.description);
    onChange(suggestion.description);
    setShowSuggestions(false);
    setSuggestions([]);
    
    // Fetch and return coordinates if callback is provided
    if (onCoordinatesChange && suggestion.place_id) {
      const coords = await fetchCoordinates(suggestion.place_id);
      if (coords) {
        onCoordinatesChange({
          latitude: coords.latitude,
          longitude: coords.longitude,
          formatted_address: coords.formatted_address || suggestion.description
        });
      }
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <MapPin className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <Input
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
          placeholder={placeholder}
          className="pr-10"
        />
        {isLoading && (
          <Loader2 className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 animate-spin" />
        )}
        {isFetchingCoords && (
          <Loader2 className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-500 w-4 h-4 animate-spin" />
        )}
        {showCoordinateStatus && hasCoordinates && !isFetchingCoords && (
          <CheckCircle className="absolute left-3 top-1/2 transform -translate-y-1/2 text-green-500 w-4 h-4" />
        )}
      </div>

      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {suggestions.map((suggestion, index) => (
            <div
              key={index}
              className="flex items-start gap-3 p-3 hover:bg-blue-50 cursor-pointer border-b last:border-b-0 transition-colors"
              onClick={() => handleSelectSuggestion(suggestion)}
            >
              <MapPin className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 text-sm truncate">
                  {suggestion.main_text}
                </p>
                <p className="text-xs text-gray-500 truncate">
                  {suggestion.secondary_text}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
