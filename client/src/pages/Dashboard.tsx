import { SalesTable } from "@/components/SalesTable";
import { CreateSaleDialog } from "@/components/CreateSaleDialog";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { ImportCSVDialog } from "@/components/ImportCSVDialog";
import logoImg from "@assets/LOGOBranding_1771926826080.png";
import { useSales } from "@/hooks/use-sales";
import { useHelmetSales } from "@/hooks/use-helmets";
import { Bike, HardHat, Droplets, Shield, Split, LayoutDashboard, ShoppingCart, CalendarDays, Bell, LogOut, CircleUser, Menu, Users, Settings, Boxes, ShoppingBag, FileText, Receipt } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export default function Dashboard({ children, contentOnly = false }: { children?: React.ReactNode, contentOnly?: boolean }) {
  const [location, setLocation] = useLocation();
  const { logoutMutation } = useAuth();
  const { data: sales = [] } = useSales();
  const { data: helmetSales = [] } = useHelmetSales();

  const motoCount = sales.filter((s: any) => (s.chassisNumber ?? "").toString().trim() !== "").length;
  const helmetCount = helmetSales.reduce((acc, s) => acc + Number(s.quantite ?? 1), 0);

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      {/* Enhanced Header */}
      <header className="border-b bg-card/80 backdrop-blur-md sticky top-0 z-50 shadow-sm shrink-0">
        <div className="px-3 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0 flex-1">
             <div className="p-1 bg-white rounded-xl overflow-hidden border shadow-sm transition-transform hover:scale-105 shrink-0 flex items-center justify-center">
                <img src={logoImg} alt="Speed Bike" className="w-10 h-10 md:w-11 md:h-11 object-contain" />
             </div>
             <div className="hidden md:flex flex-col justify-center pl-1">
               <h1 className="text-xl font-black tracking-tight uppercase italic text-primary leading-none">Speed Bike</h1>
             </div>
          </div>

          <nav className="hidden lg:flex items-center gap-2">
            {/* Primary Actions - Dash and Clients */}
            <NavLink href="/" icon={<LayoutDashboard className="w-3.5 h-3.5" />} label="Dash" active={location === '/'} isPrimary />
            <NavLink href="/gestion/clients" icon={<Users className="w-3.5 h-3.5" />} label="Clients" active={location === '/gestion/clients'} isPrimary />
            
            {/* Divider */}
            <div className="h-6 w-px bg-gray-300 mx-2" />
            
            {/* Secondary Actions - Modules */}
            <NavLink href="/oil" icon={<Droplets className="w-3.5 h-3.5" />} label="Huile" active={location === '/oil'} />
            <NavLink href="/helmets" icon={<Shield className="w-3.5 h-3.5" />} label="Casques" active={location === '/helmets'} />
            <NavLink href="/cache-selle" icon={<CircleUser className="w-3.5 h-3.5" />} label="Selle" active={location === '/cache-selle'} />
            <NavLink href="/differ" icon={<Split className="w-3.5 h-3.5" />} label="Divers" active={location === '/differ'} />
            <NavLink href="/commande" icon={<ShoppingCart className="w-3.5 h-3.5" />} label="Cmd" active={location === '/commande'} />
            <NavLink href="/reservation" icon={<CalendarDays className="w-3.5 h-3.5" />} label="Resv" active={location === '/reservation'} />
            <NavLink href="/bons-livraison" icon={<FileText className="w-3.5 h-3.5" />} label="BL" active={location === '/bons-livraison'} />
            <NavLink href="/factures" icon={<Receipt className="w-3.5 h-3.5" />} label="Factures" active={location === '/factures'} />
          </nav>
          
          <div className="flex items-center gap-3">
             <div className="hidden xl:flex items-center gap-2 mr-2">
               <StatBadge icon={<Bike className="w-3.5 h-3.5" />} label="Motos" count={motoCount} color="blue" />
               <StatBadge icon={<HardHat className="w-3.5 h-3.5" />} label="Casques" count={helmetCount} color="slate" />
             </div>
             
             <div className="flex items-center gap-1 bg-muted/30 p-1 rounded-full border">
               <NotificationsPanel />
               <ImportCSVDialog />
               <CreateSaleDialog />
               <Button 
                 variant="ghost" 
                 size="icon" 
                 className="rounded-full h-8 w-8 text-muted-foreground hover:text-destructive transition-colors"
                 onClick={() => logoutMutation.mutate()}
               >
                 <LogOut className="w-4 h-4" />
               </Button>
             </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-2 sm:p-4 min-h-0">
        {contentOnly ? children : <SalesTable />}
      </main>
      
      {/* Simple Footer */}
      <footer className="border-t py-4 text-center text-[10px] font-medium uppercase tracking-widest text-muted-foreground bg-muted/10 shrink-0">
         <p>© 2026 Speed Bike Motos • Premium Management System</p>
      </footer>
    </div>
  );
}

function NavLink({ href, icon, label, active, isPrimary = false }: { href: string, icon: React.ReactNode, label: string, active: boolean, isPrimary?: boolean }) {
  return (
    <Link href={href}>
      <a className={`flex items-center gap-1.5 px-3 py-2 rounded-md transition-all duration-200 font-bold text-xs whitespace-nowrap ${
        active 
          ? isPrimary 
            ? 'bg-red-100 text-red-700 shadow-sm scale-105 border border-red-200' 
            : 'bg-primary text-primary-foreground shadow-sm scale-105'
          : isPrimary
            ? 'text-gray-700 hover:bg-red-50 hover:text-red-600'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
      }`}>
        <span className="shrink-0">{icon}</span>
        <span>{label}</span>
      </a>
    </Link>
  );
}

function StatBadge({ icon, label, count, color }: { icon: React.ReactNode, label: string, count: number, color: 'blue' | 'slate' }) {
  const colors = {
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    slate: "bg-slate-50 text-slate-700 border-slate-100"
  };
  
  return (
    <div className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border shadow-sm whitespace-nowrap ${colors[color]}`}>
      {icon}
      <span>{label}: {count}</span>
    </div>
  );
}
