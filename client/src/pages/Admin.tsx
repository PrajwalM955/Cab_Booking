import { useAdminStats, useDrivers, useRides } from "@/hooks/use-rides";
import { useUser } from "@/hooks/use-auth";
import MapComponent from "@/components/MapComponent";
import { Loader2, Users, Car, Map as MapIcon, TrendingUp } from "lucide-react";
import { useLocation } from "wouter";

export default function AdminDashboard() {
  const { data: user } = useUser();
  const [, setLocation] = useLocation();
  const { data: stats, isLoading: statsLoading } = useAdminStats();
  const { data: drivers, isLoading: driversLoading } = useDrivers();
  const { data: rides } = useRides();

  // Protect Route
  if (user && user.role !== 'admin') {
    setLocation("/");
    return null;
  }

  if (statsLoading || driversLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Bengaluru coordinates
  const center: [number, number] = [12.9716, 77.5946];

  // Prepare map vehicles from ALL drivers
  const mapDrivers = drivers?.map(d => ({
    id: d.id,
    lat: d.lat,
    lng: d.lng,
    type: d.vehicleType,
    status: d.status
  })) || [];

  return (
    <div className="h-full flex flex-col p-4 md:p-6 lg:p-8 overflow-y-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Admin Overview</h1>
          <p className="text-muted-foreground">Monitor system health and fleet status.</p>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium bg-green-100 text-green-800 px-3 py-1 rounded-full">
          <div className="w-2 h-2 rounded-full bg-green-600 animate-pulse" />
          System Online
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatsCard 
          title="Total Rides" 
          value={stats?.totalRides || 0} 
          icon={<TrendingUp className="text-blue-600" />} 
          trend="+12% from yesterday"
        />
        <StatsCard 
          title="Active Rides" 
          value={stats?.activeRides || 0} 
          icon={<MapIcon className="text-purple-600" />} 
          trend="Currently ongoing"
        />
        <StatsCard 
          title="Available Drivers" 
          value={stats?.availableDrivers || 0} 
          icon={<Car className="text-green-600" />} 
          trend={`${drivers?.length} total in fleet`}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-[500px]">
        {/* Fleet Map */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-border shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-border bg-gray-50 flex justify-between items-center">
            <h3 className="font-bold">Live Fleet Map</h3>
            <span className="text-xs text-muted-foreground">Real-time updates</span>
          </div>
          <div className="flex-1 relative">
            <MapComponent 
              center={center} 
              vehicles={mapDrivers} 
              interactive={false} 
              zoom={12}
            />
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="bg-white rounded-3xl border border-border shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-border bg-gray-50">
            <h3 className="font-bold">Recent Activity</h3>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {rides?.slice(0, 10).map(ride => (
              <div key={ride.id} className="flex items-start gap-3 text-sm pb-3 border-b border-border last:border-0 last:pb-0">
                <div className={`
                  mt-1 w-2 h-2 rounded-full flex-shrink-0
                  ${ride.status === 'completed' ? 'bg-green-500' : 'bg-blue-500'}
                `} />
                <div>
                  <p className="font-medium text-foreground">
                    Ride #{ride.id} <span className="text-muted-foreground font-normal">was updated to</span> <span className="capitalize font-semibold">{ride.status.replace('_', ' ')}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {ride.vehicleType} • {new Date(ride.createdAt!).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatsCard({ title, value, icon, trend }: { title: string, value: number, icon: React.ReactNode, trend: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-border shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <h3 className="text-3xl font-display font-bold mt-1">{value}</h3>
        </div>
        <div className="p-3 bg-gray-50 rounded-xl">
          {icon}
        </div>
      </div>
      <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
        {trend}
      </p>
    </div>
  );
}
