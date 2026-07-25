"use client";

import { useState, useRef, useEffect } from "react";
import { 
  ArrowLeft, 
  Send, 
  Paperclip, 
  Smile, 
  MoreVertical, 
  Phone, 
  Video, 
  Search, 
  CheckCheck, 
  Camera,
  Image as ImageIcon
} from "lucide-react";

// Krece Logo (inline SVG matching assistant page styling)
function KreceLogo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="48" rx="24" fill="#1DA85A" />
      <rect x="9" y="11" width="30" height="6" rx="3" fill="white" />
      <rect x="21" y="17" width="6" height="20" rx="3" fill="white" />
      <path d="M37 8 L38.5 12 L42 13.5 L38.5 15 L37 19 L35.5 15 L32 13.5 L35.5 12 Z" fill="#FF5733" />
      <path d="M40 20 L40.8 22 L43 22.8 L40.8 23.6 L40 25.6 L39.2 23.6 L37 22.8 L39.2 22 Z" fill="#FF5733" opacity="0.6" />
    </svg>
  );
}

// Visual mockup of a printed store receipt
function ReceiptMock() {
  return (
    <div className="w-56 bg-[#fcfcf9] border border-gray-300 rounded-sm shadow-sm p-4 font-mono text-[11px] text-gray-800 leading-normal text-left">
      <div className="text-center font-bold text-gray-900 border-b border-dashed border-gray-400 pb-2 mb-2">
        <div className="text-[12px] tracking-wider">SUPERMERCADOS PERUANOS</div>
        <div>R.U.C. 20100078901</div>
        <div>AV. DE LA REPÚBLICA 123 - LIMA</div>
      </div>
      <div className="mb-2 space-y-0.5 text-gray-600 text-[10px]">
        <div>BOLETA DE VENTA ELECTRÓNICA</div>
        <div>NRO: B002-094821</div>
        <div>FECHA: 27/06/2026 09:14</div>
      </div>
      <div className="border-b border-dashed border-gray-400 pb-2 mb-2 text-gray-700">
        <div className="flex justify-between font-bold text-gray-800 mb-1">
          <span>DESCRIPCIÓN</span>
          <span>TOTAL</span>
        </div>
        <div className="flex justify-between">
          <span>1X REGISTRO INGRESO MOCK</span>
          <span>S/ 150.00</span>
        </div>
      </div>
      <div className="space-y-0.5 border-b border-dashed border-gray-400 pb-2 mb-2 text-gray-700">
        <div className="flex justify-between">
          <span>OP. GRAVADA</span>
          <span>S/ 127.12</span>
        </div>
        <div className="flex justify-between">
          <span>I.G.V. (18%)</span>
          <span>S/ 22.88</span>
        </div>
        <div className="flex justify-between font-bold text-[12px] text-gray-900 mt-1">
          <span>TOTAL</span>
          <span>S/ 150.00</span>
        </div>
      </div>
      <div className="text-center text-[9px] text-gray-500 mt-2">
        ¡Gracias por su preferencia!
      </div>
    </div>
  );
}

interface Message {
  id: string;
  sender: "bot" | "user";
  text?: string;
  image?: string; // local object URL or 'mock'
  isReceiptMock?: boolean;
  time: string;
  options?: string[];
}

export default function WhatsAppPage() {
  const [transactionType, setTransactionType] = useState<"ingreso" | "egreso" | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      sender: "bot",
      text: "¡Hola! Soy Krece, tu bot de gestión financiera. 🪙🤖\n\n¿Qué tipo de transacción deseas registrar hoy?",
      time: "09:13",
      options: ["Ingreso (Recibir un pago) 📈", "Egreso (Realizar un pago) 📉"],
    }
  ]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const getCurrentTime = () => {
    const now = new Date();
    return now.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  };

  // Triggers simulated bot typing and reply
  const triggerBotReply = (isImageReply = false, forcedType?: "ingreso" | "egreso") => {
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      
      const currentType = forcedType || transactionType || "ingreso";
      
      let text = "Recibido. Recuerda que puedes subir imágenes de tus boletas o facturas para que las procese directamente.";
      if (isImageReply) {
        if (currentType === "egreso") {
          text = "Listo, egresos registrados! ¿Algo más que quieras revisar?";
        } else {
          text = "Listo, ingresos registrados! ¿Algo más que quieras revisar?";
        }
      }

      const newBotMsg: Message = {
        id: Date.now().toString() + "-bot",
        sender: "bot",
        text,
        time: getCurrentTime(),
      };
      
      setMessages(prev => [...prev, newBotMsg]);
    }, 1500);
  };

  // Handles clicking the interactive option buttons inside bot message
  const handleSelectOption = (optionText: string) => {
    const isIngreso = optionText.includes("Ingreso");
    const typeSelected = isIngreso ? "ingreso" : "egreso";
    setTransactionType(typeSelected);

    // Remove options from the first message
    setMessages(prev => 
      prev.map(m => m.id === "1" ? { ...m, options: undefined } : m)
    );

    // Add user response message
    const newUserMsg: Message = {
      id: Date.now().toString() + "-user-choice",
      sender: "user",
      text: optionText,
      time: getCurrentTime(),
    };

    setMessages(prev => [...prev, newUserMsg]);

    // Show bot response
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      const text = isIngreso
        ? "¡Perfecto! Vamos a registrar un Ingreso. 📈\n\nPor favor, envíame la foto de tu comprobante de pago o recibo de ingresos para poder registrarlo automáticamente."
        : "¡Perfecto! Vamos a registrar un Egreso. 📉\n\nPor favor, envíame la foto de tu factura, boleta o comprobante de egreso/pago para poder registrarlo automáticamente.";
      
      const newBotMsg: Message = {
        id: Date.now().toString() + "-bot-confirm",
        sender: "bot",
        text,
        time: getCurrentTime(),
      };
      setMessages(prev => [...prev, newBotMsg]);
    }, 1200);
  };

  // Sends typed text
  const handleSendText = () => {
    if (!inputText.trim()) return;
    
    const newUserMsg: Message = {
      id: Date.now().toString() + "-user",
      sender: "user",
      text: inputText.trim(),
      time: getCurrentTime(),
    };

    setMessages(prev => [...prev, newUserMsg]);
    setInputText("");
    triggerBotReply(false);
  };

  // Simulates uploading the receipt mock
  const handleSimulateReceipt = (type: "ingreso" | "egreso") => {
    setTransactionType(type);

    const newUserMsg: Message = {
      id: Date.now().toString() + "-user-mock",
      sender: "user",
      isReceiptMock: true,
      time: getCurrentTime(),
    };

    setMessages(prev => [...prev, newUserMsg]);
    triggerBotReply(true, type);
  };

  // Handles real file uploads (image preview)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const newUserMsg: Message = {
      id: Date.now().toString() + "-user-file",
      sender: "user",
      image: url,
      time: getCurrentTime(),
    };

    setMessages(prev => [...prev, newUserMsg]);
    triggerBotReply(true);
  };

  return (
    <div className="flex flex-col h-screen w-full select-none bg-[#efeae2] font-sans antialiased text-gray-800">
      
      {/* WhatsApp Green Top Header */}
      <header className="bg-[#008069] text-white px-4 py-3 flex items-center justify-between shrink-0 shadow-md z-10">
        <div className="flex items-center space-x-2 md:space-x-3">
          <button className="p-1 hover:bg-[#005e4e] rounded-full transition-colors md:hidden">
            <ArrowLeft className="w-5 h-5" />
          </button>
          
          {/* Krece Circle Avatar */}
          <div className="w-10 h-10 rounded-full bg-[#1DA85A] flex items-center justify-center shadow-sm shrink-0 overflow-hidden">
            <KreceLogo size={40} />
          </div>
          
          <div className="flex flex-col">
            <span className="font-semibold text-[15px] md:text-[16px] leading-tight">Krece Bot</span>
            <span className="text-[11px] md:text-[12px] opacity-90 leading-tight flex items-center">
              <span className="inline-block w-2 h-2 rounded-full bg-[#53bdeb] mr-1.5 animate-pulse"></span>
              en línea
            </span>
          </div>
        </div>

        {/* Header Options Icons */}
        <div className="flex items-center space-x-4 text-white/90">
          <button className="p-1 hover:bg-[#005e4e] rounded-full transition-colors hidden sm:block">
            <Video className="w-5 h-5" />
          </button>
          <button className="p-1 hover:bg-[#005e4e] rounded-full transition-colors hidden sm:block">
            <Phone className="w-4 h-4" />
          </button>
          <button className="p-1 hover:bg-[#005e4e] rounded-full transition-colors">
            <Search className="w-5 h-5" />
          </button>
          <button className="p-1 hover:bg-[#005e4e] rounded-full transition-colors">
            <MoreVertical className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Floating Demo Actions Controller (helps user easily test receipt flows) */}
      <div className="bg-[#e9edef] px-4 py-2 border-b border-gray-300 flex items-center justify-between shrink-0 text-xs text-gray-600 gap-2 overflow-x-auto font-sans">
        <span className="font-medium whitespace-nowrap">Simular Acciones Rápidas:</span>
        <div className="flex items-center space-x-2">
          <button 
            onClick={() => handleSimulateReceipt("ingreso")}
            className="bg-[#008069] hover:bg-[#005e4e] text-white px-3 py-1 rounded-full font-medium transition-colors shadow-sm cursor-pointer whitespace-nowrap text-xs"
          >
            📈 Simular Ingreso (Recibo)
          </button>
          <button 
            onClick={() => handleSimulateReceipt("egreso")}
            className="bg-[#e65c00] hover:bg-[#cc5200] text-white px-3 py-1 rounded-full font-medium transition-colors shadow-sm cursor-pointer whitespace-nowrap text-xs"
          >
            📉 Simular Egreso (Pago)
          </button>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="bg-white hover:bg-gray-100 border border-gray-300 text-gray-700 px-3 py-1 rounded-full font-medium transition-colors shadow-sm cursor-pointer whitespace-nowrap text-xs"
          >
            📁 Subir Imagen Real
          </button>
        </div>
      </div>

      {/* Chat Messages Log Area */}
      <div 
        className="flex-1 overflow-y-auto p-4 md:px-24 md:py-6 flex flex-col space-y-3"
        style={{
          backgroundColor: "#efeae2",
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Cg fill='%23e5ddd5' fill-opacity='0.4'%3E%3Cpath d='M10 10h10v10H10zm30 0h10v10H40zM10 40h10v10H10zm30 0h10v10H40zm-20 20h10v10H20zm40 0h10v10H60z'/%3E%3C/g%3E%3C/svg%3E")`
        }}
      >
        {messages.map((msg) => {
          const isBot = msg.sender === "bot";
          return (
            <div 
              key={msg.id}
              className={`flex flex-col ${isBot ? "self-start" : "self-end"} max-w-[85%] md:max-w-[60%]`}
            >
              <div 
                className={`relative p-2.5 rounded-lg shadow-[0_1px_0.5px_rgba(0,0,0,0.13)] ${
                  isBot 
                    ? "bg-white text-gray-800 rounded-tl-none" 
                    : "bg-[#d9fdd3] text-gray-800 rounded-tr-none"
                }`}
              >
                {/* Image message rendering */}
                {msg.image && (
                  <div className="mb-2 max-w-full rounded-md overflow-hidden bg-black/5 p-1 border border-gray-200/50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                      src={msg.image} 
                      alt="Uploaded Receipt" 
                      className="max-h-72 object-contain rounded" 
                    />
                  </div>
                )}

                {/* Simulated receipt image rendering */}
                {msg.isReceiptMock && (
                  <div className="mb-2 max-w-full rounded-md overflow-hidden bg-black/5 p-2 border border-gray-200/50 flex justify-center">
                    <ReceiptMock />
                  </div>
                )}

                {/* Message text with newline rendering */}
                {msg.text && (
                  <p className="text-[14.5px] leading-relaxed whitespace-pre-line pr-10">
                    {msg.text}
                  </p>
                )}

                {/* Render interactive options if they exist */}
                {msg.options && (
                  <div className="mt-3 flex flex-col space-y-2 pb-1 pr-6">
                    {msg.options.map((opt) => (
                      <button
                        key={opt}
                        onClick={() => handleSelectOption(opt)}
                        className="w-full text-center bg-[#e7f8f2] hover:bg-[#d0f2e6] text-[#008069] active:bg-[#bcecdb] px-4 py-2.5 rounded-md font-semibold text-[13.5px] transition-colors border border-[#008069]/20 shadow-sm cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {/* If it's a receipt registration success message, render detail card */}
                {isBot && (msg.text?.includes("ingresos registrados") || msg.text?.includes("egresos registrados")) && (
                  <div className="mt-2.5 bg-green-50/70 border border-green-200/80 rounded-md p-3 text-[13px] text-gray-700 space-y-1.5 max-w-md">
                    <div className="font-semibold text-green-800 flex items-center">
                      <span className="w-2 h-2 rounded-full bg-green-500 mr-2"></span>
                      Detalle del {msg.text?.includes("ingresos") ? "Ingreso" : "Egreso"} Registrado:
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 pl-1 text-gray-600">
                      <div>💵 <b>Monto:</b></div>
                      <div className="text-gray-900 font-medium">S/ 150.00</div>
                      <div>📝 <b>Concepto:</b></div>
                      <div className="text-gray-900 font-medium">Registro Automático</div>
                      <div>📅 <b>Fecha:</b></div>
                      <div className="text-gray-900 font-medium">27/06/2026</div>
                      <div>🛡️ <b>Validado:</b></div>
                      <div className="text-green-700 font-semibold flex items-center">100% OK</div>
                    </div>
                  </div>
                )}

                {/* Time & Checkmarks footer inside bubble */}
                <div className="absolute bottom-1 right-2 flex items-center space-x-1 select-none">
                  <span className="text-[10px] text-gray-500">{msg.time}</span>
                  {!isBot && (
                    <CheckCheck className="w-4 h-4 text-[#53bdeb]" />
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Typing indicator bubble */}
        {isTyping && (
          <div className="flex flex-col self-start max-w-[85%] md:max-w-[60%]">
            <div className="bg-white text-gray-800 p-3 rounded-lg rounded-tl-none shadow-sm flex items-center space-x-2">
              <span className="text-xs text-gray-500 italic">Krece está escribiendo</span>
              <div className="flex space-x-1">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
              </div>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* WhatsApp Bottom Footer Input Area */}
      <footer className="bg-[#f0f2f5] p-2.5 flex items-center space-x-2 md:space-x-3 shrink-0 border-t border-gray-300">
        
        {/* Hidden File Input */}
        <input 
          type="file"
          accept="image/*"
          ref={fileInputRef}
          onChange={handleFileUpload}
          className="hidden"
        />

        <div className="flex items-center text-gray-500 space-x-1">
          <button className="p-2 hover:bg-gray-200 rounded-full transition-colors">
            <Smile className="w-6 h-6 text-gray-600" />
          </button>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-2 hover:bg-gray-200 rounded-full transition-colors cursor-pointer"
            title="Adjuntar Imagen"
          >
            <Paperclip className="w-6 h-6 text-gray-600 rotate-45" />
          </button>
        </div>

        {/* Text Input Box */}
        <div className="flex-1">
          <input 
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSendText()}
            placeholder="Escribe un mensaje"
            className="w-full bg-white rounded-lg px-4 py-2.5 text-[15px] text-gray-800 placeholder-gray-500 border border-transparent focus:outline-none focus:border-gray-300 shadow-sm"
          />
        </div>

        {/* Send Button */}
        <div>
          <button 
            onClick={handleSendText}
            className="p-2.5 bg-[#00a884] hover:bg-[#008f70] text-white rounded-full transition-colors flex items-center justify-center shadow-sm cursor-pointer"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </footer>
    </div>
  );
}
