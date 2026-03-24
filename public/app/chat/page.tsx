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
    background-color: #3b82f6;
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
  const [loading, setLoading] = useState(false); // Sending message
  const [listening, setListening] = useState(false); // Voice active
  const [error, setError] = useState<string | null>(null);

  // ================= 1. AUTH CHECK =================
  useEffect(() => {
    const auth = getAuth();
    if (!auth || auth.role !== "patient") {
      router.replace("/login");
      return;
    }
    setToken(auth.token);
    if(auth.patientId){
      setPatientId(auth.patientId);
    }
  }, [router]);

  // ================= 2. AUTO SCROLL =================
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // ================= 3. SPEECH SETUP =================
  useEffect(() => {
    if (typeof window === "undefined") return;

    const { SpeechRecognition, webkitSpeechRecognition } = window as unknown as IWindow;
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

  const startListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.start();
      } catch {}
    } else {
      alert("Microphone not supported in this browser.");
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) recognitionRef.current.stop();
  };

  // ================= 4. FILE HANDLING =================
  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const removeFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ================= 5. SEND LOGIC (The Core Brain) =================
  const sendMessage = async () => {
    // Validation
    if ((!input.trim() && !file) || loading || !patientId) return;

    const userText = input.trim();
    const currentFile = file;

    // Optimistic Update
    const userMsg: ChatMessage = {
      role: "user",
      content: userText || "Analyze this file",
      file_name: currentFile?.name,
    };

    setMessages((prev) => [...prev, userMsg]);
    
    // Reset UI
    setInput("");
    if (listening) stopListening();
    removeFile();
    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();

      // --- PROMPT ENGINEERING START ---
      const baseInstruction = `
        INSTRUCTIONS FOR AI:
        - Answer the user's question naturally and directly.
        - Do NOT force a fixed structure if the question is simple.
        - If the question asks for explanation or analysis, you MAY organize the answer using clear sections.
        - Keep the response short, relevant, and focused on what the user asked.
        - Use simple language for patients.

        Only use headings if they improve clarity.
      `;


      let contextInstruction = "";

      if (currentFile) {
        const isImage = currentFile.type.startsWith("image/");
        const isAudio = currentFile.type.startsWith("audio/");
        
        if (isImage) {
          contextInstruction = `CONTEXT: The user uploaded a MEDICAL IMAGE.
          - Identify valid findings visible in the image only.
          - If unclear, say so.`;
        } else if (isAudio) {
          contextInstruction = `CONTEXT: The user uploaded an AUDIO file (transcribed).
          - Treat this as spoken narrative.
          - Do NOT ask for images.`;
        } else {
          // Text/PDF/Doc
          contextInstruction = `CONTEXT: The user uploaded a TEXT DOCUMENT.
          - This is PURE TEXT. 
          - Do NOT hallucinate that this is an X-ray or scan.
          - Do NOT ask for images.
          - Analyze the text content only.`;
        }
      } else {
        // No File
        contextInstruction = `CONTEXT: No file uploaded. 
        - Answer based on the patient's history or current question only.
        - Do NOT ask for images unless absolutely critical.`;
      }

      formData.append(
        "question",
        `${baseInstruction}\n\n${contextInstruction}\n\nUSER QUESTION: ${userText}`
      );

      formData.append("language", language);
      // --- PROMPT ENGINEERING END ---

      if (currentFile) formData.append("file", currentFile);

      const res = await fetch(
        `${API_BASE}/chat/${encodeURIComponent(patientId)}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      );

      if (!res.ok) throw new Error("Chat failed");

      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer },
      ]);
    } catch (e) {
      console.error(e);
      setMessages((prev) => [
        ...prev,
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

  // ================= UI RENDER =================
  return (
    <>
      <style>{styles}</style>
      <div className="min-h-screen bg-slate-50 flex flex-col relative overflow-hidden">
        
        {/* Decorative Background */}
        <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-blue-50/80 to-transparent pointer-events-none"></div>

        {/* --- LISTENING OVERLAY --- */}
        {listening && (
          <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-900/80 backdrop-blur-md animate-fade-in">
            <div className="bg-white rounded-3xl p-10 shadow-2xl flex flex-col items-center space-y-8 w-full max-w-sm mx-4 transform transition-all scale-100">
              <h2 className="text-xl font-bold text-slate-800 tracking-tight">Listening...</h2>
              
              <div className="relative flex items-center justify-center">
                <div className="absolute w-40 h-40 bg-blue-400 rounded-full animate-ping opacity-20"></div>
                <div className="absolute w-32 h-32 bg-blue-500 rounded-full animate-pulse opacity-20"></div>
                <div className="relative z-10 w-24 h-24 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-xl shadow-blue-500/30">
                   <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor" className="w-10 h-10 text-white">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 1.5a3 3 0 013 3v7.5a3 3 0 01-6 0v-7.5a3 3 0 013-3z" />
                    </svg>
                </div>
              </div>

              <div className="flex items-center gap-2 h-8">
                <div className="wave-bar"></div><div className="wave-bar"></div><div className="wave-bar"></div><div className="wave-bar"></div><div className="wave-bar"></div>
              </div>

              <div className="w-full text-center">
                <p className="text-lg font-medium text-slate-800 min-h-[28px]">{input || "Speak now..."}</p>
              </div>

              <button onClick={stopListening} className="px-8 py-3 bg-slate-100 text-slate-600 font-semibold rounded-full hover:bg-slate-200 transition-colors shadow-sm">
                Stop Listening
              </button>
            </div>
          </div>
        )}

        {/* --- HEADER --- */}
        <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-xl border-b border-slate-200/60">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
               <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                    </svg>
               </div>
               <div>
                  <h1 className="text-base font-bold text-slate-900 leading-tight">Patient AI Chat</h1>
                  {patientId && <p className="text-[10px] text-slate-500 font-medium">ID: <span className="text-blue-600">{patientId}</span></p>}
               </div>
            </div>
            
            <button onClick={handleLogout} className="text-xs font-medium text-slate-500 hover:text-red-600 px-3 py-1.5 rounded-lg border border-transparent hover:bg-red-50 transition-colors">
              Logout
            </button>
          </div>
        </header>

        {/* --- MAIN CHAT AREA --- */}
        <main className="flex-1 max-w-4xl mx-auto w-full px-4 py-6 flex flex-col h-[calc(100vh-64px)]">
            
            <section className="bg-white rounded-2xl shadow-lg shadow-slate-200/50 border border-slate-100 flex flex-col flex-1 overflow-hidden relative z-0">
                
                {/* Chat Title */}
                <div className="px-5 py-3 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">AI Assistant Active</h2>
                </div>

                {/* Messages List */}
                <div ref={chatContainerRef} className="flex-1 p-5 overflow-y-auto bg-white space-y-4 no-scrollbar scroll-smooth">
                    {messages.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-3 opacity-60">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-16 h-16">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.159 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                            </svg>
                            <p className="text-sm font-medium">Ask about your health, reports, or symptoms.</p>
                        </div>
                    )}

                    {messages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                            <div className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm shadow-sm ${
                                msg.role === "user" 
                                ? "bg-blue-600 text-white rounded-tr-none" 
                                : "bg-slate-100 text-slate-800 rounded-tl-none border border-slate-200"
                            }`}>
                                <div className="flex items-center gap-2 mb-1 opacity-80">
                                    <span className="text-[10px] font-bold uppercase tracking-wider">{msg.role === "user" ? "You" : "Medical Agent"}</span>
                                </div>
                                
                                {msg.file_name && (
                                    <div className="flex items-center gap-2 mb-2 bg-black/10 p-2 rounded-lg">
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                            <path fillRule="evenodd" d="M15.621 4.379a3 3 0 00-4.242 0l-7 7a3 3 0 004.241 4.243h.001l.497-.5a.75.75 0 011.064 1.057l-.498.501-.002.002a4.5 4.5 0 01-6.364-6.364l7-7a4.5 4.5 0 016.368 6.36l-3.455 3.553A2.625 2.625 0 119.52 9.52l3.45-3.451a.75.75 0 111.061 1.06l-3.45 3.451a1.125 1.125 0 001.587 1.595l3.454-3.553a3 3 0 000-4.242z" clipRule="evenodd" />
                                        </svg>
                                        <span className="text-xs font-medium truncate">{msg.file_name}</span>
                                    </div>
                                )}
                                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                            </div>
                        </div>
                    ))}

                    {loading && (
                        <div className="flex justify-start">
                            <div className="bg-white border border-slate-100 px-4 py-3 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-2">
                                <div className="flex space-x-1">
                                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></div>
                                </div>
                                <span className="text-xs text-slate-400 font-medium">Thinking...</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Input Footer */}
                <div className="p-4 bg-white border-t border-slate-100">
                    
                    {/* File Badge */}
                    {file && (
                        <div className="mb-2 flex items-center gap-2 text-xs bg-blue-50 border border-blue-100 text-blue-700 rounded-lg px-3 py-1.5 w-fit animate-fade-in">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
                                <path fillRule="evenodd" d="M15.621 4.379a3 3 0 00-4.242 0l-7 7a3 3 0 004.241 4.243h.001l.497-.5a.75.75 0 011.064 1.057l-.498.501-.002.002a4.5 4.5 0 01-6.364-6.364l7-7a4.5 4.5 0 016.368 6.36l-3.455 3.553A2.625 2.625 0 119.52 9.52l3.45-3.451a.75.75 0 111.061 1.06l-3.45 3.451a1.125 1.125 0 001.587 1.595l3.454-3.553a3 3 0 000-4.242z" clipRule="evenodd" />
                            </svg>
                            <span className="truncate max-w-[200px] font-medium">{file.name}</span>
                            <button onClick={removeFile} className="hover:text-red-500 ml-1">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                    <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                                </svg>
                            </button>
                        </div>
                    )}

                    {/*LANGUAGE SELECTOR */}
                    <div className="mb-2 flex justify-end">
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="text-xs px-3 py-1 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      >
                        <option value="en">English</option>
                        <option value="ta">தமிழ் (Tamil)</option>
                        <option value="hi">हिन्दी (Hindi)</option>
                        <option value="te">తెలుగు (Telugu)</option>
                      </select>
                    </div>

                    {/* Capsule Input */}
                    <div className="flex items-center gap-2 bg-slate-100 rounded-full px-2 py-1.5 border border-transparent focus-within:border-blue-300 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100 transition-all">
                        
                        <input type="file" hidden ref={fileInputRef} onChange={handleFilePick} accept="image/*,audio/*,.pdf,.txt,.doc,.docx" />

                        <button type="button" onClick={() => fileInputRef.current?.click()} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-100 rounded-full transition-colors" title="Upload">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                            </svg>
                        </button>

                        <input 
                            type="text" 
                            className="flex-1 bg-transparent border-none focus:ring-0 text-sm text-slate-800 placeholder:text-slate-400 px-2 outline-none" 
                            placeholder="Type or speak..." 
                            value={input} 
                            onChange={(e) => setInput(e.target.value)} 
                            onKeyDown={(e) => e.key === "Enter" && sendMessage()} 
                        />

                        <button type="button" onClick={startListening} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-100 rounded-full transition-colors" title="Voice Input">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 1.5a3 3 0 013 3v7.5a3 3 0 01-6 0v-7.5a3 3 0 013-3z" />
                            </svg>
                        </button>

                        <button onClick={sendMessage} disabled={(!input.trim() && !file) || loading} className="p-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors shadow-md shadow-blue-500/20">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 pl-0.5">
                                <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
                            </svg>
                        </button>

                    </div>
                </div>
            </section>
        </main>
      </div>
    </>
  );
}