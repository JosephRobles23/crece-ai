"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  Home, 
  Wallet, 
  Camera, 
  BookOpen, 
  MessageSquare, 
  LogOut, 
  Check, 
  Lock, 
  ChevronRight, 
  TrendingUp, 
  FileText,
  AlertTriangle
} from "lucide-react";
import { Card, Button } from "@crece/ui";

// Inline Crece Logo
function CreceLogo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="48" rx="16" fill="#1DA85A" />
      <rect x="9" y="11" width="30" height="6" rx="3" fill="white" />
      <rect x="21" y="17" width="6" height="20" rx="3" fill="white" />
      <path d="M37 8 L38.5 12 L42 13.5 L38.5 15 L37 19 L35.5 15 L32 13.5 L35.5 12 Z" fill="#FF5733" />
      <path d="M40 20 L40.8 22 L43 22.8 L40.8 23.6 L40 25.6 L39.2 23.6 L37 22.8 L39.2 22 Z" fill="#FF5733" opacity="0.6" />
    </svg>
  );
}

interface CapturedDoc {
  id: string;
  name: string;
  amount: number;
  date: string;
  type: "ingreso" | "egreso";
}

export default function SemillaPlatformPage() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"inicio" | "finanzas" | "captura" | "aprender" | "chat">("inicio");
  const [monthlySales, setMonthlySales] = useState<number>(3500);
  const [selectedNode, setSelectedNode] = useState<number | null>(null);
  
  // Chat Mock States
  const [chatMessages, setChatMessages] = useState<Array<{ sender: "bot" | "user"; text: string }>>([
    { sender: "bot", text: "¡Hola! Soy Crece. 🪙 En tu Plan Semilla puedo guiarte a ordenar tus ingresos informales y enseñarte cómo tramitar tu RUC 10 gratis para no perder más dinero. ¿Qué te gustaría saber hoy?" }
  ]);
  
  // Receipt mock upload list
  const [capturedDocs, setCapturedDocs] = useState<CapturedDoc[]>([
    { id: "1", name: "Boleta #012 - Venta Ropa", amount: 150, date: "27/06/2026", type: "ingreso" },
    { id: "2", name: "Recibo Almuerzo Menú", amount: 25, date: "26/06/2026", type: "egreso" }
  ]);

  const [simulatedDocName, setSimulatedDocName] = useState("");
  const [simulatedDocAmount, setSimulatedDocAmount] = useState("");
  const [simulatedDocType, setSimulatedDocType] = useState<"ingreso" | "egreso">("ingreso");

  // RUC steps check state
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: false,
    4: false,
    5: false,
    6: false,
    7: false,
    8: false,
    9: false,
    10: false,
  });

  // Calculate informal losses dynamically based on slider (using system green and terracotta colors)
  const losses = useMemo(() => {
    const igvLost = monthlySales * 0.18 * 0.35;
    const corporateClientLost = monthlySales * 0.20;
    const financingPenalty = monthlySales * 0.07;
    const totalLost = igvLost + corporateClientLost + financingPenalty;
    return {
      igvLost: Math.round(igvLost),
      corporateClientLost: Math.round(corporateClientLost),
      financingPenalty: Math.round(financingPenalty),
      totalLost: Math.round(totalLost)
    };
  }, [monthlySales]);

  const toggleStep = (stepIndex: number) => {
    setCompletedSteps(prev => ({
      ...prev,
      [stepIndex]: !prev[stepIndex]
    }));
  };

  const handleChatQuestion = (question: string, answer: string) => {
    setChatMessages(prev => [...prev, { sender: "user", text: question }]);
    setTimeout(() => {
      setChatMessages(prev => [...prev, { sender: "bot", text: answer }]);
    }, 500);
  };

  const handleAddSimulatedDoc = () => {
    if (!simulatedDocAmount) return;
    const newDoc: CapturedDoc = {
      id: Date.now().toString(),
      name: simulatedDocName.trim() || `Movimiento Manual ${simulatedDocType === "ingreso" ? "📈" : "📉"}`,
      amount: parseFloat(simulatedDocAmount),
      date: new Date().toLocaleDateString("es-PE"),
      type: simulatedDocType
    };
    setCapturedDocs(prev => [newDoc, ...prev]);
    setSimulatedDocName("");
    setSimulatedDocAmount("");
  };

  // Custom static Sidebar for Plan Semilla containing only the plan modules
  const customSidebar = (
    <div className="w-64 border-r border-[var(--border)] bg-[var(--ivory)] flex flex-col h-screen shrink-0 p-4 justify-between font-sans">
      <div className="space-y-6">
        
        {/* Logo */}
        <div className="flex items-center space-x-2.5 px-2 py-1 select-none">
          <CreceLogo size={32} />
          <span className="font-extrabold text-xl tracking-tight text-[var(--olive)] font-serif">
            Tesor<span className="text-[#FF5733]">ito</span>
          </span>
        </div>

        {/* Navigation Modules */}
        <div className="space-y-6">
          <div>
            <p className="uppercase font-bold text-[var(--olive-light)] text-[10px] tracking-[0.08em] px-2.5 mb-2 select-none">
              Mi Plan Semilla
            </p>
            <div className="space-y-1">
              {[
                { id: "inicio", label: "Mi Camino (RUC)", icon: Home },
                { id: "finanzas", label: "Finanzas Simplificadas", icon: Wallet },
                { id: "captura", label: "Captura & Fotos", icon: Camera },
                { id: "aprender", label: "Calculadora & Guías", icon: BookOpen },
                { id: "chat", label: "Asistente IA", icon: MessageSquare }
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setActiveTab(item.id as any); setSelectedNode(null); setSidebarOpen(false); }}
                    className={`flex items-center space-x-3 w-full text-left px-3 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all border-none cursor-pointer ${
                      active 
                        ? "bg-[var(--olive)] text-[var(--ivory)]" 
                        : "bg-transparent text-[var(--olive-mid)] hover:bg-[var(--muted)]/40 hover:text-[var(--olive)]"
                    }`}
                  >
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* User profile / Logout card */}
      <div className="border-t border-[var(--border)] pt-4">
        <button
          type="button"
          onClick={() => router.push("/login")}
          className="flex w-full items-center gap-3 border-none bg-transparent cursor-pointer text-left"
        >
          <div
            className="flex shrink-0 items-center justify-center rounded-full bg-[var(--olive)] text-[var(--ivory)] font-bold text-sm"
            style={{ width: 36, height: 36 }}
          >
            S
          </div>
          <div className="flex min-w-0 flex-1 flex-col text-left">
            <span className="truncate text-[var(--olive)] text-[13.5px] font-semibold">
              Plan Semilla
            </span>
            <span className="text-[var(--olive-light)] text-[11px] font-medium hover:underline">
              Salir de la Demo
            </span>
          </div>
        </button>
      </div>
    </div>
  );

  // Custom static Topbar inline matching the platform header spacing and components
  const customTopbar = (
    <div
      className="flex shrink-0 items-center border-b border-[var(--border)] bg-[var(--ivory)] justify-between"
      style={{ height: 64, padding: "0 16px", gap: 12 }}
    >
      {/* Mobile Hamburger toggle button */}
      <button
        type="button"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="flex items-center justify-center rounded-lg text-[var(--olive)] transition-colors hover:bg-[var(--muted)]/40 md:hidden border-none bg-transparent cursor-pointer"
        style={{ width: 40, height: 40 }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 12h18M3 6h18M3 18h18" />
        </svg>
      </button>

      {/* Mode Switcher Badge */}
      <div
        className="flex items-center border border-[#E4E8DD] bg-white rounded-xl"
        style={{ gap: 10, padding: "8px 12px" }}
      >
        <div
          className="flex shrink-0 items-center justify-center bg-[#1DA85A] text-white font-bold"
          style={{ width: 24, height: 24, borderRadius: 7, fontSize: 11 }}
        >
          🌱
        </div>
        <span
          className="truncate text-[var(--olive)] font-semibold text-[13px]"
        >
          Plan Semilla (Demo)
        </span>
      </div>

      {/* Mock Search Bar */}
      <div className="hidden flex-1 md:block">
        <input
          type="text"
          placeholder="Buscar lección, gasto, RUC..."
          className="w-full max-w-md border border-[var(--border)] bg-white text-[var(--olive)] placeholder:text-[var(--olive-light)] focus:border-[var(--olive-mid)] focus:outline-none"
          style={{ borderRadius: 12, padding: "8px 14px", fontSize: 13.5 }}
          readOnly
        />
      </div>

      <div className="flex-1 md:hidden" />

      {/* Help / Ask button */}
      <button
        onClick={() => setActiveTab("chat")}
        className="inline-flex shrink-0 items-center bg-[var(--olive)] hover:bg-[var(--olive-mid)] text-[var(--ivory)] transition-colors border-none cursor-pointer"
        style={{ gap: 8, borderRadius: 12, padding: "8px 16px", fontSize: 13.5, fontWeight: 600 }}
      >
        <MessageSquare className="w-4 h-4 text-[var(--lime)]" />
        <span className="hidden sm:inline">Preguntar a Crece</span>
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--ivory)] font-sans antialiased text-slate-800">
      
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Desktop sidebar */}
      <div className="hidden shrink-0 md:block">
        {customSidebar}
      </div>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-y-0 left-0 z-50 md:hidden">
          {customSidebar}
        </div>
      )}

      {/* Main content pane */}
      <div className="flex min-w-0 flex-1 flex-col bg-[var(--ivory)] overflow-hidden">
        
        {/* Render our custom TopBar */}
        {customTopbar}
        
        {/* Platform Content Wrapper */}
        <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-6">
          
          {/* Header Banner - Seed Plan Identity (Clean styling matching platform branding) */}
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center bg-white p-6 rounded-2xl border border-[var(--border)] shadow-[0_4px_20px_rgba(0,0,0,0.01)]">
            <div className="flex items-center space-x-3.5">
              <div className="p-2.5 bg-[#1DA85A] rounded-xl text-white">
                <CreceLogo size={32} />
              </div>
              <div>
                <h1 className="font-serif text-3xl font-bold text-[var(--olive)]">
                  Crece Semilla 🌱
                </h1>
                <p className="text-xs text-[var(--olive-light)]">
                  Ordena tu plata y aprende las reglas del juego financiero sin costo.
                </p>
              </div>
            </div>
          </div>

          {/* Grid Layout splits content for desktop views */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left Column (5 spans) - Roadmap path, always visible to anchor gamification */}
            <div className="lg:col-span-5 space-y-6">
              
              {/* Gamification progress tracker */}
              <Card className="p-5 border-[var(--border)] shadow-none">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-sm text-[var(--olive)]">Camino de Formalización</h3>
                  <span className="bg-green-100 text-green-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                    S/ 0/mes
                  </span>
                </div>
                
                <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[var(--olive-mid)]">
                  <span>Módulos completados</span>
                  <span className="text-green-600 font-bold">50% (2 de 4)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full mt-1.5 overflow-hidden">
                  <div className="bg-[#1DA85A] h-full rounded-full transition-all duration-500" style={{ width: "50%" }} />
                </div>

                <div className="mt-4 bg-red-50 rounded-xl p-3.5 border-l-4 border-[var(--terracotta)] text-xs leading-relaxed text-[var(--terracotta)] flex items-start space-x-2.5 shadow-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--terracotta)] mt-0.5" />
                  <span>
                    ¡Estás perdiendo aprox. <b>S/ {losses.totalLost} al mes</b> por operar de forma informal! Completa tus módulos para obtener tu RUC gratis.
                  </span>
                </div>
              </Card>

              {/* Duolingo Winding Roadmap Board (uses brand green colors instead of orange) */}
              <Card className="p-6 border-[var(--border)] shadow-none flex flex-col items-center justify-center relative min-h-[380px] overflow-hidden bg-white">
                
                {/* Winding path SVG */}
                <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none">
                  <svg width="100%" height="340" viewBox="0 0 200 340" fill="none" className="overflow-visible stroke-green-100">
                    <path d="M100 20 C180 80, 180 120, 100 170 C20 220, 20 260, 100 310" stroke="#1DA85A" strokeWidth="4" strokeLinecap="round" strokeDasharray="6,6" opacity="0.4" />
                  </svg>
                </div>

                {/* Path Nodes overlay */}
                <div className="relative z-10 w-full h-[320px]">
                  
                  {/* Node 1: El Diagnóstico (Completado) */}
                  <div className="absolute left-[85px] top-[10px] flex flex-col items-center">
                    <button 
                      onClick={() => setSelectedNode(1)}
                      className="w-11 h-11 rounded-full bg-[#1DA85A] text-white flex items-center justify-center shadow-md border-2 border-white hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                    >
                      <Check className="w-4.5 h-4.5" />
                    </button>
                    <span className="text-[9px] font-bold text-slate-500 mt-1 text-center bg-white px-2 py-0.5 rounded-full border border-slate-200 shadow-sm">
                      1. Diagnóstico
                    </span>
                  </div>

                  {/* Node 2: Ordenar Plata (Completado) */}
                  <div className="absolute left-[135px] top-[95px] flex flex-col items-center">
                    <button 
                      onClick={() => setSelectedNode(2)}
                      className="w-11 h-11 rounded-full bg-[#1DA85A] text-white flex items-center justify-center shadow-md border-2 border-white hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                    >
                      <Check className="w-4.5 h-4.5" />
                    </button>
                    <span className="text-[9px] font-bold text-slate-500 mt-1 text-center bg-white px-2 py-0.5 rounded-full border border-slate-200 shadow-sm">
                      2. Ordenar Plata
                    </span>
                  </div>

                  {/* Node 3: Subir Boleta (En curso / Pulsando) */}
                  <div className="absolute left-[40px] top-[180px] flex flex-col items-center">
                    <div className="relative">
                      <span className="absolute -inset-1 rounded-full bg-[#1DA85A]/30 animate-ping"></span>
                      <button 
                        onClick={() => setSelectedNode(3)}
                        className="relative w-12 h-12 rounded-full bg-[#1DA85A] text-white flex items-center justify-center shadow-lg border-2 border-white hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                      >
                        <Camera className="w-5 h-5 animate-pulse" />
                      </button>
                    </div>
                    <span className="text-[9px] font-bold text-green-700 mt-1 text-center bg-green-50 px-2 py-0.5 rounded-full border border-green-200 shadow-sm">
                      3. Subir Boleta
                    </span>
                  </div>

                  {/* Node 4: Obtener RUC (Bloqueado) */}
                  <div className="absolute left-[85px] top-[265px] flex flex-col items-center">
                    <button 
                      onClick={() => setSelectedNode(4)}
                      className="w-10 h-10 rounded-full bg-slate-200 text-slate-400 flex items-center justify-center shadow border-2 border-white cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                    </button>
                    <span className="text-[9px] font-bold text-slate-400 mt-1 text-center bg-slate-50 px-2 py-0.5 rounded-full border border-slate-200">
                      4. Sacar RUC
                    </span>
                  </div>
                </div>

                {/* Node Explanation Overlay Modal */}
                {selectedNode && (
                  <div className="absolute inset-0 bg-white/98 z-20 p-5 flex flex-col justify-between rounded-xl border">
                    <div className="space-y-4">
                      <h4 className="font-extrabold text-[var(--olive)] text-base border-b pb-2">
                        {selectedNode === 1 && "Módulo 1: Diagnóstico de Pérdidas"}
                        {selectedNode === 2 && "Módulo 2: Ordenamiento de Cuentas"}
                        {selectedNode === 3 && "Módulo 3: Primer Registro Real"}
                        {selectedNode === 4 && "Módulo 4: Tramitar Mi RUC 10"}
                      </h4>
                      <p className="text-xs leading-relaxed text-slate-600">
                        {selectedNode === 1 && "Has aprendido cuánto dinero estás perdiendo actualmente al no contar con un RUC. La pérdida se debe al desaprovechamiento del IGV en tus compras (crédito fiscal), la incapacidad de emitir facturas para clientes grandes y las altas tasas de interés de los créditos no regulados."}
                        {selectedNode === 2 && "En este nivel has aprendido a clasificar manualmente tus ingresos y egresos, visualizando tu saldo de liquidez neto mensual. ¡Tus cuentas ya están más claras!"}
                        {selectedNode === 3 && "¡Tu reto actual es subir una foto de comprobante! Ve a la pestaña de 'Captura', carga tu boleta o simula una carga para activar el siguiente paso."}
                        {selectedNode === 4 && "El último paso para formalizarte es tramitar tu RUC 10 de forma gratuita en SUNAT. Ve a la pestaña 'Aprender' para seguir el asistente de 10 pasos."}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setSelectedNode(null)}
                        className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold text-xs cursor-pointer text-center border"
                      >
                        Cerrar
                      </button>
                      {selectedNode === 3 && (
                        <button 
                          onClick={() => { setSelectedNode(null); setActiveTab("captura"); }}
                          className="flex-1 bg-[#1DA85A] hover:bg-green-700 text-white py-2.5 rounded-xl font-bold text-xs cursor-pointer text-center border-none"
                        >
                          Ir a Captura
                        </button>
                      )}
                      {selectedNode === 4 && (
                        <button 
                          onClick={() => { setSelectedNode(null); setActiveTab("aprender"); }}
                          className="flex-1 bg-[#1DA85A] hover:bg-green-700 text-white py-2.5 rounded-xl font-bold text-xs cursor-pointer text-center border-none"
                        >
                          Ir a Aprender RUC
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Right Column (7 spans) - Active Tab Content Pane */}
            <div className="lg:col-span-7 flex flex-col space-y-6">
              
              {/* TAB 1: INICIO OVERVIEW */}
              {activeTab === "inicio" && (
                <Card className="p-6 border-[var(--border)] shadow-none space-y-4">
                  <h3 className="font-extrabold text-base text-[var(--olive)] flex items-center gap-1.5">
                    <Home className="w-5 h-5 text-[var(--olive)]" />
                    ¡Bienvenido al Plan Semilla!
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600">
                    El Plan Semilla está diseñado específicamente para emprendedores informales que desean dar el paso a la formalización sin dolores de cabeza. 
                  </p>
                  
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <h4 className="font-bold text-xs text-[var(--olive)]">¿Por qué completar esta ruta?</h4>
                    <ul className="text-xs space-y-2 text-slate-600 list-disc list-inside">
                      <li>Calcula tus pérdidas mensuales de forma interactiva.</li>
                      <li>Registra tus cuentas (ingresos y gastos) de forma simple.</li>
                      <li>Tramita tu RUC 10 de forma gratuita en 10 pasos.</li>
                      <li>Habilita herramientas SUNAT automáticas al formalizarte.</li>
                    </ul>
                  </div>

                  <div className="flex gap-3">
                    <Button 
                      variant="primary"
                      onClick={() => setActiveTab("aprender")}
                      className="flex-1"
                    >
                      Calcular Dinero Perdido
                    </Button>
                    <Button 
                      variant="secondary"
                      onClick={() => setActiveTab("captura")}
                      className="flex-1"
                    >
                      Registrar Gastos
                    </Button>
                  </div>
                </Card>
              )}

              {/* TAB 2: FINANZAS */}
              {activeTab === "finanzas" && (
                <div className="space-y-6">
                  
                  {/* Metric widgets */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white rounded-xl p-4 border border-[var(--border)] text-center">
                      <span className="text-[10px] font-bold text-green-700 uppercase">Ingresos del Mes</span>
                      <p className="font-extrabold text-lg text-green-800 mt-1">S/ 4,500.00</p>
                    </div>
                    <div className="bg-white rounded-xl p-4 border border-[var(--border)] text-center">
                      <span className="text-[10px] font-bold text-red-700 uppercase">Egresos del Mes</span>
                      <p className="font-extrabold text-lg text-red-800 mt-1">S/ 2,800.00</p>
                    </div>
                    <div className="bg-white rounded-xl p-4 border border-[var(--border)] text-center flex flex-col justify-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Liquidez Neta</span>
                      <p className="font-extrabold text-lg text-slate-700 mt-1">S/ 1,700.00</p>
                    </div>
                  </div>

                  {/* Cashflow listing */}
                  <Card className="p-5 border-[var(--border)] shadow-none space-y-3">
                    <h4 className="font-bold text-xs text-slate-500 uppercase tracking-wider">Historial de Liquidez Simplificado</h4>
                    <div className="divide-y divide-slate-100 text-xs">
                      <div className="flex justify-between items-center py-2.5">
                        <div>
                          <p className="font-bold text-slate-700">Venta de Ropa (Efectivo)</p>
                          <span className="text-[10px] text-slate-400">27/06/2026 · Registro Manual</span>
                        </div>
                        <span className="font-extrabold text-green-600">+S/ 150.00</span>
                      </div>
                      <div className="flex justify-between items-center py-2.5">
                        <div>
                          <p className="font-bold text-slate-700">Pago Proveedor Telas</p>
                          <span className="text-[10px] text-slate-400">25/06/2026 · Registro Manual</span>
                        </div>
                        <span className="font-extrabold text-red-500">-S/ 1,200.00</span>
                      </div>
                      <div className="flex justify-between items-center py-2.5">
                        <div>
                          <p className="font-bold text-slate-700">Cobro Venta Mayorista</p>
                          <span className="text-[10px] text-slate-400">24/06/2026 · Registro Manual</span>
                        </div>
                        <span className="font-extrabold text-green-600">+S/ 3,000.00</span>
                      </div>
                    </div>
                  </Card>

                  {/* SUNAT integrations mock block */}
                  <div className="bg-amber-50 rounded-xl border border-amber-200 p-4 relative overflow-hidden flex items-start space-x-3">
                    <Lock className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-xs text-amber-900 leading-tight">Integraciones Bancarias y Tributarias Bloqueadas</h4>
                      <p className="text-[11px] text-amber-800 leading-relaxed">
                        La conciliación automática bancaria y la sincronización con SUNAT RVIE/RCE no están disponibles en el plan informal sin RUC. <b>¡Formalízate gratis para activarlas!</b>
                      </p>
                    </div>
                  </div>

                </div>
              )}

              {/* TAB 3: CAPTURA */}
              {activeTab === "captura" && (
                <div className="space-y-6">
                  
                  {/* Upload panel */}
                  <Card className="p-5 border-[var(--border)] shadow-none space-y-4">
                    <h4 className="font-bold text-xs text-slate-500 uppercase tracking-wider">Subir nuevo comprobante (Mock)</h4>
                    
                    <div className="space-y-3">
                      <input 
                        type="text"
                        placeholder="Descripción del documento (ej. Compras de Hilo)"
                        value={simulatedDocName}
                        onChange={(e) => setSimulatedDocName(e.target.value)}
                        className="w-full h-11 border border-slate-200 rounded-lg px-3 text-xs bg-slate-50 outline-none focus:border-[var(--olive)]"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input 
                          type="number"
                          placeholder="Monto (S/)"
                          value={simulatedDocAmount}
                          onChange={(e) => setSimulatedDocAmount(e.target.value)}
                          className="w-full h-11 border border-slate-200 rounded-lg px-3 text-xs bg-slate-50 outline-none focus:border-[var(--olive)]"
                        />
                        <select
                          value={simulatedDocType}
                          onChange={(e) => setSimulatedDocType(e.target.value as "ingreso" | "egreso")}
                          className="w-full h-11 border border-slate-200 rounded-lg px-2 text-xs bg-slate-50 outline-none focus:border-[var(--olive)] font-medium"
                        >
                          <option value="ingreso">Ingreso 📈</option>
                          <option value="egreso">Egreso 📉</option>
                        </select>
                      </div>
                    </div>

                    <Button 
                      onClick={handleAddSimulatedDoc}
                      className="w-full"
                    >
                      Registrar Comprobante Manualmente
                    </Button>
                  </Card>

                  {/* List of captured files */}
                  <Card className="p-5 border-[var(--border)] shadow-none space-y-3">
                    <h4 className="font-bold text-xs text-slate-500 uppercase tracking-wider">Historial de Comprobantes</h4>
                    <div className="divide-y divide-slate-100 text-xs">
                      {capturedDocs.map((doc) => (
                        <div key={doc.id} className="flex justify-between items-center py-2.5">
                          <div className="flex items-center space-x-2.5">
                            <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 border border-slate-200">
                              <FileText className="w-4.5 h-4.5" />
                            </div>
                            <div>
                              <p className="font-bold text-slate-700">{doc.name}</p>
                              <span className="text-[10px] text-slate-400">{doc.date}</span>
                            </div>
                          </div>
                          <span className={`font-extrabold ${doc.type === "ingreso" ? "text-green-600" : "text-red-500"}`}>
                            {doc.type === "ingreso" ? "+" : "-"}S/ {doc.amount.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </Card>

                  {/* Comprobantes electronicos warning */}
                  <div className="bg-amber-50 rounded-xl border border-amber-200 p-4 flex items-start space-x-3">
                    <Lock className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-xs text-amber-900 leading-tight">Comprobantes Electrónicos Deshabilitados</h4>
                      <p className="text-[11px] text-amber-800 leading-relaxed">
                        La emisión y recepción de comprobantes electrónicos automáticos (RVIE y RCE) solo están disponibles para usuarios formales con RUC activo.
                      </p>
                    </div>
                  </div>

                </div>
              )}

              {/* TAB 4: APRENDER */}
              {activeTab === "aprender" && (
                <div className="space-y-6">
                  
                  {/* Dynamic Informal Loss Calculator */}
                  <Card className="p-5 border-[var(--border)] shadow-none space-y-4">
                    <div className="flex justify-between items-center border-b pb-2">
                      <h4 className="font-bold text-xs text-slate-500 uppercase tracking-wider">Calculadora de Pérdida Informal</h4>
                      <span className="bg-red-100 text-[var(--terracotta)] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">Pérdida de Dinero Estimada</span>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex justify-between items-center text-sm font-semibold">
                        <span className="text-slate-600">Ventas Mensuales Estimadas:</span>
                        <span className="text-[#1DA85A] font-extrabold text-base">S/ {monthlySales.toLocaleString("es-PE")}</span>
                      </div>
                      <input 
                        type="range"
                        min="500"
                        max="15000"
                        step="500"
                        value={monthlySales}
                        onChange={(e) => setMonthlySales(parseInt(e.target.value))}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#1DA85A]"
                      />
                    </div>

                    <div className="pt-2.5 space-y-2.5 text-xs text-slate-600">
                      <div className="flex justify-between">
                        <span>Crédito Fiscal (IGV) no aprovechado en insumos (18%):</span>
                        <span className="font-semibold text-slate-700">S/ {losses.igvLost}.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Pérdidas de ventas a empresas (clientes corporativos, 20%):</span>
                        <span className="font-semibold text-slate-700">S/ {losses.corporateClientLost}.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Intereses por financiamientos informales (sobrecostos):</span>
                        <span className="font-semibold text-slate-700">S/ {losses.financingPenalty}.00</span>
                      </div>
                      <div className="flex justify-between text-base font-extrabold border-t border-dashed pt-3 mt-2.5 text-[var(--terracotta)]">
                        <span>Pérdida Total Mensual Estimada:</span>
                        <span>S/ {losses.totalLost}.00</span>
                      </div>
                    </div>
                  </Card>

                  {/* 10 checkable step guides */}
                  <Card className="p-5 border-[var(--border)] shadow-none space-y-4">
                    <div>
                      <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider">Pasos para Obtener tu RUC 10 Gratis</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">Sigue esta guía secuencial interactiva para formalizarte en SUNAT.</p>
                    </div>

                    <div className="space-y-2.5">
                      {[
                        "Descargar la App Personas SUNAT en tu dispositivo celular. 📱",
                        "Seleccionar la opción 'Inscríbete en el RUC' usando tu DNI. 👤",
                        "Verificar que tu DNI esté vigente y validar tus datos biométricos. 👁️",
                        "Registrar tu correo electrónico y celular de contacto vigentes. 📧",
                        "Definir tu actividad económica principal y actividades secundarias. 🛠️",
                        "Elegir el Régimen Tributario recomendado (¡Elige el Nuevo RUS!). 📈",
                        "Indicar y declarar la fecha oficial del inicio de tus actividades. 📅",
                        "Registrar y validar tu domicilio fiscal oficial (vivienda o local comercial). 🏠",
                        "Recibir tu clave SOL y Ficha RUC directamente en tu correo electrónico. 📩",
                        "¡Felicidades! Activa tu clave SOL y emite boletas electrónicas gratuitas. 🎉"
                      ].map((stepText, idx) => {
                        const stepNum = idx + 1;
                        const isChecked = completedSteps[stepNum] || false;
                        return (
                          <div 
                            key={stepNum} 
                            onClick={() => toggleStep(stepNum)}
                            className={`flex items-start space-x-3 p-2.5 rounded-lg border transition-colors cursor-pointer ${
                              isChecked 
                                ? "bg-green-50/40 border-green-100 text-slate-500" 
                                : "bg-slate-50/40 border-slate-200 hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border mt-0.5 transition-colors ${
                              isChecked ? "bg-green-500 border-green-500 text-white" : "border-slate-300 bg-white"
                            }`}>
                              {isChecked && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <div className="text-[11.5px] leading-snug">
                              <span className="font-bold mr-1">{stepNum}.</span>
                              <span className={isChecked ? "line-through text-slate-400" : ""}>{stepText}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Card>

                </div>
              )}

              {/* TAB 5: CHAT */}
              {activeTab === "chat" && (
                <Card className="flex flex-col border-[var(--border)] shadow-none h-[480px] bg-slate-50 p-0 overflow-hidden">
                  
                  {/* Chat messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3.5 flex flex-col bg-white">
                    {chatMessages.map((msg, idx) => {
                      const isBot = msg.sender === "bot";
                      return (
                        <div 
                          key={idx} 
                          className={`flex flex-col ${isBot ? "self-start" : "self-end"} max-w-[85%]`}
                        >
                          <div className={`p-3 rounded-2xl shadow-sm text-xs leading-relaxed ${
                            isBot 
                              ? "bg-slate-100 text-slate-700 rounded-tl-none border" 
                              : "bg-[var(--olive)] text-[var(--ivory)] rounded-tr-none"
                          }`}>
                            <p className="whitespace-pre-line">{msg.text}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Suggestion Quick Chips */}
                  <div className="p-3 bg-slate-50 border-t border-slate-200 space-y-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-1 block">Consultas Rápidas:</span>
                    <div className="flex flex-col space-y-1.5">
                      <button 
                        onClick={() => handleChatQuestion(
                          "¿Qué es el Nuevo RUS?", 
                          "El Régimen Único Simplificado (Nuevo RUS) es ideal para pequeños negocios informales. Te permite pagar una cuota fija mensual de S/ 20 si tus ingresos no superan los S/ 5,000 al mes, y no estás obligado a declarar IGV anual ni presentar balances complejos."
                        )}
                        className="text-left bg-white hover:bg-slate-100 border border-slate-200 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-slate-600 flex items-center justify-between cursor-pointer font-sans"
                      >
                        <span>📈 ¿Qué es el Nuevo RUS?</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                      <button 
                        onClick={() => handleChatQuestion(
                          "¿Cómo saco mi clave SOL?", 
                          "Puedes obtener tu clave SOL descargando la app 'Personas SUNAT' en tu celular, seleccionando la opción para generar clave SOL por validación biométrica con tu DNI. Es totalmente gratuito y automático."
                        )}
                        className="text-left bg-white hover:bg-slate-100 border border-slate-200 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-slate-600 flex items-center justify-between cursor-pointer font-sans"
                      >
                        <span>🔑 ¿Cómo saco mi clave SOL?</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                      <button 
                        onClick={() => handleChatQuestion(
                          "¿Qué limites tiene el RUS?", 
                          "El Nuevo RUS tiene un límite máximo de S/ 8,000 al mes (Categoría 2, pagando S/ 50 al mes). Si tus ingresos superan ese monto, deberás tributar en un régimen superior como el Régimen MYPE o el Régimen Especial (RER)."
                        )}
                        className="text-left bg-white hover:bg-slate-100 border border-slate-200 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-slate-600 flex items-center justify-between cursor-pointer font-sans"
                      >
                        <span>⚠️ ¿Qué limites tiene el RUS?</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                    </div>
                  </div>

                </Card>
              )}

            </div>

          </div>

        </div>

      </div>
      
    </div>
  );
}
