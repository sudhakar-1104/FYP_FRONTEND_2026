"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuth, clearAuth } from "@/lib/auth";

// ================= CONFIG =================
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

// ================= TYPES =================
interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  file_name?: string;
  created_at?: string;
}

interface IWindow extends Window {
  webkitSpeechRecognition: any;
  SpeechRecognition: any;
}

// ================= STYLES (Sound Wave Animation) =================
const styles = `
  @keyframes sound-wave {
    0%, 100% { height: 10px; }
    50% { height: 24px; }
  }
  .wave-bar {
    animation: sound-wave 1s ease-in-out infinite;
    background-color: #0d9488; /* teal-600 */
    width: 4px;
    border-radius: 9999px;
  }
  .wave-bar:nth-child(1) { animation-duration: 0.8s; }
  .wave-bar:nth-child(2) { animation-duration: 1.1s; }
  .wave-bar:nth-child(3) { animation-duration: 1.3s; }
  .wave-bar:nth-child(4) { animation-duration: 0.9s; }
  .wave-bar:nth-child(5) { animation-duration: 1.2s; }
  
  .no-scrollbar::-webkit-scrollbar { display: none; }
  .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
`;

// ================= COMPONENT =================
export default function ChatPage() {
  const router = useRouter();
  
  // --- Refs ---
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // --- Auth & User State ---
  const [token, setToken] = useState("");
  const [patientId, setPatientId] = useState("");

  // --- Chat State ---
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);

  // ---------- MULTILINGUAL ----------
  const [language, setLanguage] = useState("en");

  // --- UI State ---
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ================= 1. AUTH CHECK =================
  useEffect(() => {
    const auth = getAuth();
    if (!auth || auth.role !== "patient") {
      router.replace("/login");
      return;
    }
    setToken(auth.token);
    if (auth.patientId) setPatientId(auth.patientId);
  }, [router]);

  // ================= 2. AUTO SCROLL =================
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop =
        chatContainerRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // ================= 3. SPEECH SETUP =================
  useEffect(() => {
    if (typeof window === "undefined") return;

    const { SpeechRecognition, webkitSpeechRecognition } =
      window as unknown as IWindow;
    const SpeechAPI = SpeechRecognition || webkitSpeechRecognition;
    if (!SpeechAPI) return;

    const recognition = new SpeechAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang =
      language === "ta"
        ? "ta-IN"
        : language === "hi"
        ? "hi-IN"
        : language === "te"
        ? "te-IN"
        : "en-US";

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInput(transcript);
    };

    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
  }, [language]);

  const startListening = () => recognitionRef.current?.start();
  const stopListening = () => recognitionRef.current?.stop();

  // ================= 4. FILE HANDLING =================
  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setFile(e.target.files[0]);
  };

  const removeFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ================= 5. SEND LOGIC =================
  const sendMessage = async () => {
    if ((!input.trim() && !file) || loading || !patientId) return;

    const userMsg: ChatMessage = {
      role: "user",
      content: input || "Analyze this file",
      file_name: file?.name,
    };

    setMessages((p) => [...p, userMsg]);
    setInput("");
    removeFile();
    if (listening) stopListening();
    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("question", input);
      formData.append("language", language);
      if (file) formData.append("file", file);

      const res = await fetch(
        `${API_BASE}/chat/${encodeURIComponent(patientId)}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      );

      const data = await res.json();
      setMessages((p) => [
        ...p,
        { role: "assistant", content: data.answer },
      ]);
    } catch {
      setMessages((p) => [
        ...p,
        {
          role: "assistant",
          content: "I could not process that request. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    clearAuth();
    router.replace("/login");
  };

  // ================= UI =================
  return (
    <div className="min-h-screen bg-[#f4f7f9] font-sans text-slate-900 overflow-hidden flex flex-col relative">
      <style>{styles}</style>

      {/* LOGIN BACKGROUND */}
      <div className="absolute inset-0 z-0 opacity-40">
        <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-teal-200/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] bg-blue-200/40 rounded-full blur-[100px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px]" />
      </div>

      {/* HEADER */}
      <nav className="relative z-20 bg-white/70 backdrop-blur-md border-b border-slate-200/60">
        <div className="max-w-5xl mx-auto px-6 h-20 flex items-center justify-between">
          <span className="text-xl font-bold">
            AI-POWERED<span className="text-teal-600">CHAT</span>
          </span>
          <button
            onClick={handleLogout}
            className="text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-teal-600 transition"
          >
            Logout
          </button>
        </div>
      </nav>

      {/* --- MAIN CHAT AREA --- */}
      <main className="relative z-10 flex-1 max-w-5xl mx-auto w-full px-6 py-10 flex flex-col h-[calc(100vh-80px)] overflow-hidden">
          <section className="bg-white rounded-[2.5rem] border border-slate-200 shadow-xl shadow-slate-200/50 flex flex-col flex-1 overflow-hidden">
              
              {/* Messages List */}
              <div ref={chatContainerRef} className="flex-1 p-8 overflow-y-auto bg-white space-y-8 no-scrollbar scroll-smooth">
                  {messages.length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center text-center opacity-20">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-20 h-20 text-[#0f172a] mb-4">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.628.282a2 2 0 01-1.806 0l-.628-.282a6 6 0 00-3.86-.517l-2.387.477a2 2 0 00-1.022.547" />
                          </svg>
                          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#0f172a]">Secure Clinical Environment Ready</p>
                      </div>
                  )}

                  {messages.map((msg, idx) => (
                      <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} animate-in slide-in-from-bottom-2`}>
                          <div className={`max-w-[80%] px-6 py-5 rounded-[1.8rem] shadow-sm ${
                              msg.role === "user" 
                              ? "bg-[#0f172a] text-white rounded-br-none" 
                              : "bg-slate-50 text-slate-800 rounded-tl-none border border-slate-100 shadow-inner"
                          }`}>
                              <div className="flex items-center gap-2 mb-2 opacity-50">
                                  <span className="text-[10px] font-black uppercase tracking-widest">{msg.role === "user" ? "Client Identity" : "Authority: Nexus AI"}</span>
                              </div>
                              
                              {msg.file_name && (
                                  <div className="flex items-center gap-3 mb-3 bg-black/10 p-3 rounded-xl border border-white/5">
                                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                          <path fillRule="evenodd" d="M15.621 4.379a3 3 0 00-4.242 0l-7 7a3 3 0 004.241 4.243h.001l.497-.5a.75.75 0 011.064 1.057l-.498.501-.002.002a4.5 4.5 0 01-6.364-6.364l7-7a4.5 4.5 0 016.368 6.36l-3.455 3.553A2.625 2.625 0 119.52 9.52l3.45-3.451a.75.75 0 111.061 1.06l-3.45 3.451a1.125 1.125 0 001.587 1.595l3.454-3.553a3 3 0 000-4.242z" clipRule="evenodd" />
                                      </svg>
                                      <span className="text-[10px] font-bold uppercase tracking-widest truncate max-w-[200px]">{msg.file_name}</span>
                                  </div>
                              )}
                              <p className="text-sm leading-relaxed font-medium whitespace-pre-wrap">{msg.content}</p>
                          </div>
                      </div>
                  ))}

                  {loading && (
                      <div className="flex justify-start animate-pulse">
                          <div className="bg-slate-50 border border-slate-100 px-6 py-4 rounded-[1.5rem] rounded-tl-none shadow-sm flex items-center gap-3">
                              <div className="flex space-x-1.5">
                                  <div className="w-1.5 h-1.5 bg-[#0f172a]/40 rounded-full animate-bounce"></div>
                                  <div className="w-1.5 h-1.5 bg-[#0f172a]/40 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                  <div className="w-1.5 h-1.5 bg-[#0f172a]/40 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                              </div>
                              <span className="text-[10px] font-black uppercase tracking-widest text-[#0f172a]/40">Synthesizing...</span>
                          </div>
                      </div>
                  )}
              </div>

              {/* Input Footer */}
              <div className="p-8 bg-white border-t border-slate-100">
                  
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                      {/* File Badge */}
                      <div className="min-h-[32px]">
                        {file && (
                            <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest bg-slate-50 border border-slate-200 text-[#0f172a] rounded-xl px-4 py-2 w-fit animate-in fade-in slide-in-from-left-2">
                                <span className="truncate max-w-[200px]">{file.name}</span>
                                <button onClick={removeFile} className="hover:text-red-500 transition-colors">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                                    </svg>
                                </button>
                            </div>
                        )}
                      </div>

                      {/*LANGUAGE SELECTOR */}
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-300">Input Mode</span>
                        <select
                          value={language}
                          onChange={(e) => setLanguage(e.target.value)}
                          className="text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-4 focus:ring-slate-50 transition-all appearance-none cursor-pointer text-[#0f172a]"
                        >
                          <option value="en">English (US)</option>
                          <option value="ta">தமிழ் (Tamil)</option>
                          <option value="hi">हिन्दी (Hindi)</option>
                          <option value="te">తెలుగు (Telugu)</option>
                        </select>
                      </div>
                  </div>

                  {/* Capsule Input */}
                  <div className="flex items-center gap-3 bg-slate-50 rounded-[2rem] p-3 border border-slate-200 focus-within:border-[#0f172a] focus-within:bg-white focus-within:ring-4 focus-within:ring-slate-50 transition-all">
                      
                      <input type="file" hidden ref={fileInputRef} onChange={handleFilePick} accept="image/*,audio/*,.pdf,.txt,.doc,.docx" />

                      <button type="button" onClick={() => fileInputRef.current?.click()} className="p-4 bg-white rounded-2xl text-slate-400 hover:text-[#0f172a] hover:shadow-md transition-all group" title="Upload">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                          </svg>
                      </button>

                      <input 
                          type="text" 
                          className="flex-1 bg-transparent border-none focus:ring-0 text-sm font-medium text-[#0f172a] placeholder:text-slate-400 px-4 outline-none" 
                          placeholder="Inquire clinical data or state symptoms..." 
                          value={input} 
                          onChange={(e) => setInput(e.target.value)} 
                          onKeyDown={(e) => e.key === "Enter" && sendMessage()} 
                      />

                      <button type="button" onClick={startListening} className={`p-4 rounded-2xl transition-all ${listening ? 'bg-red-50 text-red-500' : 'bg-white text-slate-400 hover:text-[#0f172a] hover:shadow-md'}`} title="Voice Input">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 1.5a3 3 0 013 3v7.5a3 3 0 01-6 0v-7.5a3 3 0 013-3z" />
                          </svg>
                      </button>

                      <button 
                        onClick={sendMessage} 
                        disabled={(!input.trim() && !file) || loading} 
                        className="p-5 bg-[#0f172a] text-white rounded-[1.5rem] hover:bg-slate-800 disabled:opacity-30 transition-all shadow-xl shadow-slate-200 flex items-center group"
                      >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 group-hover:translate-x-1 transition-transform">
                              <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
                          </svg>
                      </button>
                  </div>
              </div>
          </section>

          <div className="mt-8 flex justify-between items-center opacity-40 px-4">
             <div className="flex gap-4">
               {[1,2,3].map(i => <div key={i} className="h-1 w-1 rounded-full bg-[#0f172a]" />)}
             </div>
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em]">Secure Link: AES-256 Enabled</p>
          </div>
      </main>
    </div>
  );
}