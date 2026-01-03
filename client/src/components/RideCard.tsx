import { Ride, Driver } from "@shared/schema";
import { Car, Clock, MapPin, CheckCircle2, Navigation } from "lucide-react";
import { format } from "date-fns";

type RideWithDriver = Ride & { driver: Driver | null };

export function RideCard({ ride }: { ride: RideWithDriver }) {
  const statusColors: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
    driver_assigned: "bg-blue-100 text-blue-800 border-blue-200",
    driver_arriving: "bg-indigo-100 text-indigo-800 border-indigo-200",
    ride_started: "bg-purple-100 text-purple-800 border-purple-200",
    en_route: "bg-pink-100 text-pink-800 border-pink-200",
    completed: "bg-green-100 text-green-800 border-green-200",
  };

  const statusLabels: Record<string, string> = {
    pending: "Finding Driver...",
    driver_assigned: "Driver Found",
    driver_arriving: "Arriving Soon",
    ride_started: "Ride Started",
    en_route: "On The Way",
    completed: "Arrived",
  };

  return (
    <div className="bg-white rounded-2xl p-4 border border-border shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-3">
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${statusColors[ride.status] || "bg-gray-100 text-gray-800"}`}>
            {statusLabels[ride.status] || ride.status}
          </span>
          <span className="text-xs text-muted-foreground">
            #{ride.id} • {ride.createdAt && format(new Date(ride.createdAt), 'h:mm a')}
          </span>
        </div>
        <div className="text-right">
          <p className="font-bold text-sm capitalize">{ride.vehicleType}</p>
        </div>
      </div>

      <div className="space-y-3 relative pl-4 border-l-2 border-dashed border-muted ml-1.5 py-1">
        <div className="relative">
          <div className="absolute -left-[23px] top-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white ring-1 ring-green-200" />
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-0.5">Pickup</p>
          <p className="text-sm font-medium text-foreground truncate w-full" title={`${ride.pickupLat}, ${ride.pickupLng}`}>
            {ride.pickupLat.toFixed(4)}, {ride.pickupLng.toFixed(4)}
          </p>
        </div>
        
        <div className="relative">
          <div className="absolute -left-[23px] top-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white ring-1 ring-red-200" />
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-0.5">Drop</p>
          <p className="text-sm font-medium text-foreground truncate w-full" title={`${ride.dropLat}, ${ride.dropLng}`}>
            {ride.dropLat.toFixed(4)}, {ride.dropLng.toFixed(4)}
          </p>
        </div>
      </div>

      {ride.driver && (
        <div className="mt-4 pt-3 border-t border-border flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
            <Car size={20} />
          </div>
          <div>
            <p className="text-sm font-bold">{ride.driver.name}</p>
            <p className="text-xs text-muted-foreground capitalize">{ride.driver.vehicleType}</p>
          </div>
          {ride.status === 'en_route' && (
            <div className="ml-auto animate-pulse">
              <Navigation className="text-blue-500 w-5 h-5" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
