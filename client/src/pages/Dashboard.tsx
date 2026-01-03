import { useState } from "react";
import { useRides, useCreateRide } from "@/hooks/use-rides";
import { useUser } from "@/hooks/use-auth";
import MapComponent from "@/components/MapComponent";
import { RideCard } from "@/components/RideCard";
import { Car, Truck, Ambulance, Loader2, ArrowRight, MapPin } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

// --- Constants ---
const VEHICLE_TYPES = [
  { id: "auto", label: "Auto", icon: Car, price: "₹40" },
  { id: "cab", label: "Prime", icon: Car, price: "₹80" },
  { id: "ambulance", label: "Ambulance", icon: Ambulance, price: "₹0" },
  { id: "truck", label: "Logistics", icon: Truck, price: "₹150" },
];

export default function Dashboard() {
  const { data: user, isLoading: userLoading } = useUser();
  const { data: rides, isLoading: ridesLoading } = useRides();
  const { mutate: createRide, isPending: isCreating } = useCreateRide();
  const { toast } = useToast();

  const [pickup, setPickup] = useState<{ lat: number; lng: number } | null>(null);
  const [drop, setDrop] = useState<{ lat: number; lng: number } | null>(null);
  const [mode, setMode] = useState<"pickup" | "drop">("pickup");
  const [selectedVehicle, setSelectedVehicle] = useState("auto");
  const [returnTrip, setReturnTrip] = useState(false);

  // Bengaluru coordinates default
  const center: [number, number] = [12.9716, 77.5946];

  const handleMapClick = (lat: number, lng: number) => {
    if (mode === "pickup") {
      setPickup({ lat, lng });
      setMode("drop");
      toast({ title: "Pickup set", description: "Now select your destination." });
    } else {
      setDrop({ lat, lng });
      toast({ title: "Drop set", description: "Select vehicle and confirm booking." });
    }
  };

  const handleBookRide = () => {
    if (!pickup || !drop) {
      toast({ variant: "destructive", title: "Missing location", description: "Please set pickup and drop locations." });
      return;
    }

    if (!user) return;

    // Client-side limit check (backend also enforces this)
    const activeRides = rides?.filter(r => ['pending', 'driver_assigned', 'en_route', 'ride_started'].includes(r.status)) || [];
    if (activeRides.length >= 3) {
      toast({ variant: "destructive", title: "Limit Reached", description: "You cannot have more than 3 active rides." });
      return;
    }

    createRide({
      userId: user.id,
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      dropLat: drop.lat,
      dropLng: drop.lng,
      vehicleType: selectedVehicle,
      returnTrip,
    }, {
      onSuccess: () => {
        toast({ title: "Ride Requested", description: "Searching for nearby drivers..." });
        // Reset state but keep map view
        setPickup(null);
        setDrop(null);
        setMode("pickup");
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Booking Failed", description: err.message });
      }
    });
  };

  if (userLoading || ridesLoading) {
    return (
      <div className="h-full flex items-center justify-center bg-muted/20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Active rides for the current user
  const userRides = rides?.filter(r => r.userId === user?.id).sort((a, b) => b.id - a.id) || [];
  
  // Collect all vehicles from active rides to show on map (plus simulating nearby empty ones)
  const mapVehicles = rides
    ?.filter(r => r.driver && ['driver_assigned', 'en_route', 'ride_started'].includes(r.status))
    .map(r => ({
      id: r.driver!.id,
      lat: r.currentLat || r.driver!.lat,
      lng: r.currentLng || r.driver!.lng,
      type: r.driver!.vehicleType,
      status: r.status
    })) || [];

  return (
    <div className="h-full flex flex-col md:flex-row relative">
      
      {/* --- Left Panel (Booking & List) --- */}
      <div className="w-full md:w-[400px] bg-white border-r border-border flex flex-col h-[50vh] md:h-full overflow-hidden shadow-2xl z-10">
        
        {/* Booking Form */}
        <div className="p-6 border-b border-border bg-gradient-to-b from-white to-gray-50">
          <h2 className="text-xl font-display font-bold mb-4">Request a Ride</h2>
          
          <div className="space-y-4 mb-6">
            <div className={`
              p-3 rounded-xl border transition-all cursor-pointer
              ${mode === 'pickup' ? 'border-green-500 ring-1 ring-green-500 bg-green-50/50' : 'border-border hover:border-gray-400'}
            `} onClick={() => setMode('pickup')}>
              <p className="text-xs text-muted-foreground uppercase font-bold mb-1">Pickup Location</p>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                <p className="text-sm font-medium truncate">
                  {pickup ? `${pickup.lat.toFixed(4)}, ${pickup.lng.toFixed(4)}` : "Click on map to set"}
                </p>
              </div>
            </div>

            <div className={`
              p-3 rounded-xl border transition-all cursor-pointer
              ${mode === 'drop' ? 'border-red-500 ring-1 ring-red-500 bg-red-50/50' : 'border-border hover:border-gray-400'}
            `} onClick={() => setMode('drop')}>
              <p className="text-xs text-muted-foreground uppercase font-bold mb-1">Drop Location</p>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500" />
                <p className="text-sm font-medium truncate">
                  {drop ? `${drop.lat.toFixed(4)}, ${drop.lng.toFixed(4)}` : "Click on map to set"}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 mb-6">
            {VEHICLE_TYPES.map((v) => (
              <button
                key={v.id}
                onClick={() => setSelectedVehicle(v.id)}
                className={`
                  flex flex-col items-center justify-center p-2 rounded-xl border transition-all
                  ${selectedVehicle === v.id 
                    ? 'bg-primary text-primary-foreground border-primary shadow-lg scale-105' 
                    : 'bg-white text-muted-foreground border-transparent hover:bg-secondary'}
                `}
              >
                <v.icon size={20} className="mb-1" />
                <span className="text-[10px] font-bold">{v.label}</span>
                <span className="text-[10px] opacity-70">{v.price}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 mb-6">
            <input 
              type="checkbox" 
              id="return" 
              checked={returnTrip}
              onChange={(e) => setReturnTrip(e.target.checked)}
              className="rounded border-gray-300 text-primary focus:ring-primary"
            />
            <label htmlFor="return" className="text-sm font-medium">Book Return Trip</label>
          </div>

          <button
            onClick={handleBookRide}
            disabled={isCreating || !pickup || !drop}
            className={`
              w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all
              ${isCreating || !pickup || !drop 
                ? 'bg-muted text-muted-foreground cursor-not-allowed' 
                : 'bg-primary text-primary-foreground shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0'}
            `}
          >
            {isCreating ? <Loader2 className="animate-spin" /> : <>Confirm Ride <ArrowRight size={18} /></>}
          </button>
        </div>

        {/* Active Rides List */}
        <div className="flex-1 overflow-y-auto p-4 bg-muted/20">
          <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3 px-1">Your Rides</h3>
          <div className="space-y-3 pb-20 md:pb-0">
            {userRides.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <Car className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>No rides yet.</p>
              </div>
            ) : (
              userRides.map(ride => <RideCard key={ride.id} ride={ride} />)
            )}
          </div>
        </div>
      </div>

      {/* --- Map Area --- */}
      <div className="flex-1 h-[50vh] md:h-full relative">
        <MapComponent 
          center={center}
          pickup={pickup}
          drop={drop}
          vehicles={mapVehicles}
          onMapClick={handleMapClick}
        />
        
        {/* Floating helper text */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[400] bg-white/90 backdrop-blur px-4 py-2 rounded-full shadow-lg border border-border pointer-events-none">
          <p className="text-sm font-medium flex items-center gap-2">
            <MapPin className={`w-4 h-4 ${mode === 'pickup' ? 'text-green-500' : 'text-red-500'}`} />
            {mode === 'pickup' ? "Click map to set Pickup" : "Click map to set Drop"}
          </p>
        </div>
      </div>

    </div>
  );
}
