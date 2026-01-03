import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-defaulticon-compatibility';
import 'leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css';
import { User, Car, Truck, Ambulance, MapPin, Navigation } from 'lucide-react';
import { renderToString } from 'react-dom/server';

// --- Icons ---
const createIcon = (iconComponent: React.ReactNode, color: string) => {
  return L.divIcon({
    html: `<div class="w-10 h-10 rounded-full bg-white shadow-lg flex items-center justify-center border-2" style="border-color: ${color}; color: ${color};">${renderToString(iconComponent)}</div>`,
    className: 'custom-marker-icon bg-transparent border-none',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -20],
  });
};

const pickupIcon = createIcon(<MapPin className="w-5 h-5 fill-current" />, '#16a34a'); // Green
const dropIcon = createIcon(<MapPin className="w-5 h-5 fill-current" />, '#dc2626'); // Red
const carIcon = createIcon(<Car className="w-5 h-5 fill-current" />, '#2563eb'); // Blue
const truckIcon = createIcon(<Truck className="w-5 h-5 fill-current" />, '#d97706'); // Amber
const ambulanceIcon = createIcon(<Ambulance className="w-5 h-5 fill-current" />, '#dc2626'); // Red

const vehicleIcons: Record<string, L.DivIcon> = {
  auto: carIcon,
  cab: carIcon,
  ambulance: ambulanceIcon,
  truck: truckIcon,
};

// --- Helper Components ---
function MapEvents({ onMapClick }: { onMapClick: (e: L.LeafletMouseEvent) => void }) {
  useMapEvents({
    click: onMapClick,
  });
  return null;
}

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, map.getZoom());
  }, [center, map]);
  return null;
}

// --- Props ---
interface MapComponentProps {
  center: [number, number];
  zoom?: number;
  pickup?: { lat: number; lng: number } | null;
  drop?: { lat: number; lng: number } | null;
  vehicles?: Array<{ id: number; lat: number; lng: number; type: string; status: string }>;
  onMapClick?: (lat: number, lng: number) => void;
  interactive?: boolean;
}

export default function MapComponent({
  center,
  zoom = 13,
  pickup,
  drop,
  vehicles = [],
  onMapClick,
  interactive = true,
}: MapComponentProps) {
  
  const handleMapClick = (e: L.LeafletMouseEvent) => {
    if (onMapClick && interactive) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    }
  };

  return (
    <div className="w-full h-full rounded-none md:rounded-3xl overflow-hidden shadow-inner border border-border/50 bg-muted/20">
      <MapContainer 
        center={center} 
        zoom={zoom} 
        scrollWheelZoom={true} 
        className="w-full h-full z-0"
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        />
        
        <MapEvents onMapClick={handleMapClick} />
        {/* <MapUpdater center={center} />  Optional: auto-center map if prop changes */}

        {/* Pickup Marker */}
        {pickup && (
          <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon}>
            <Popup>Pickup Location</Popup>
          </Marker>
        )}

        {/* Drop Marker */}
        {drop && (
          <Marker position={[drop.lat, drop.lng]} icon={dropIcon}>
            <Popup>Drop Location</Popup>
          </Marker>
        )}

        {/* Route Line */}
        {pickup && drop && (
          <Polyline 
            positions={[[pickup.lat, pickup.lng], [drop.lat, drop.lng]]}
            pathOptions={{ color: '#2563eb', weight: 4, dashArray: '10, 10', opacity: 0.6 }} 
          />
        )}

        {/* Vehicles */}
        {vehicles.map((v) => (
          <Marker 
            key={v.id} 
            position={[v.lat, v.lng]} 
            icon={vehicleIcons[v.type] || carIcon}
          >
            <Popup>
              <div className="text-center">
                <span className="font-bold capitalize">{v.type}</span>
                <br />
                <span className="text-xs text-muted-foreground">{v.status}</span>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
