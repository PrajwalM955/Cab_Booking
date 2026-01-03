import { Link, useLocation } from "wouter";
import { User, LogOut, Map, LayoutDashboard } from "lucide-react";
import { useUser, useLogout } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

export function Layout({ children }: { children: React.ReactNode }) {
  const { data: user } = useUser();
  const { mutate: logout } = useLogout();
  const [location] = useLocation();
  const { toast } = useToast();

  const handleLogout = () => {
    logout(undefined, {
      onSuccess: () => {
        toast({ title: "Logged out successfully" });
      },
    });
  };

  if (!user) return <>{children}</>;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 bg-white border-b border-border shadow-sm z-50">
        <h1 className="text-xl font-display font-bold text-primary">RideFlow</h1>
        <button onClick={handleLogout} className="p-2 text-muted-foreground hover:text-destructive">
          <LogOut size={20} />
        </button>
      </div>

      {/* Desktop Sidebar / Nav */}
      <aside className="hidden md:flex flex-col w-20 lg:w-64 bg-white border-r border-border h-screen sticky top-0 z-50">
        <div className="p-6 flex flex-col h-full">
          <div className="mb-8 flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-primary-foreground font-bold text-xl shadow-lg shadow-primary/20">
              R
            </div>
            <span className="font-display font-bold text-xl hidden lg:block tracking-tight">RideFlow</span>
          </div>

          <nav className="flex-1 space-y-2">
            <NavItem 
              href="/" 
              active={location === "/"} 
              icon={<Map size={20} />} 
              label="Book Ride" 
            />
            {user.role === 'admin' && (
              <NavItem 
                href="/admin" 
                active={location === "/admin"} 
                icon={<LayoutDashboard size={20} />} 
                label="Admin Panel" 
              />
            )}
          </nav>

          <div className="pt-6 border-t border-border mt-auto">
            <div className="flex items-center gap-3 mb-4 px-2">
              <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-secondary-foreground font-bold">
                {user.username.charAt(0).toUpperCase()}
              </div>
              <div className="hidden lg:block overflow-hidden">
                <p className="text-sm font-medium truncate">{user.username}</p>
                <p className="text-xs text-muted-foreground capitalize">{user.role}</p>
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="flex items-center gap-3 w-full p-3 rounded-xl hover:bg-destructive/10 hover:text-destructive transition-colors text-muted-foreground"
            >
              <LogOut size={20} />
              <span className="hidden lg:block font-medium text-sm">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 relative h-[calc(100vh-64px)] md:h-screen overflow-hidden bg-background">
        {children}
      </main>
    </div>
  );
}

function NavItem({ href, active, icon, label }: { href: string, active: boolean, icon: React.ReactNode, label: string }) {
  return (
    <Link 
      href={href} 
      className={`
        flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group
        ${active 
          ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25' 
          : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
        }
      `}
    >
      <span className={`${active ? 'text-primary-foreground' : 'text-muted-foreground group-hover:text-foreground'}`}>
        {icon}
      </span>
      <span className="hidden lg:block font-medium text-sm">{label}</span>
    </Link>
  );
}
