"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveAuth } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

interface LoginResponse {
  access_token: string;
  token_type: string;
  password_reset_required?: boolean;
}

interface MeResponse {
  id: number;
  username: string;
  role: "admin" | "doctor" | "patient" | "lab_tech" | "lab technician";
  patient_id?: string | null;
}

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New State for Live Clock and Navigation Overlay
  const [time, setTime] = useState(new Date());
  const [showInfo, setShowInfo] = useState(false);
  const [selectedMember, setSelectedMember] = useState<any | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ username, password }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || "Invalid credentials");
      }

      const data: LoginResponse = await res.json();
      const token = data.access_token;

      if (data.password_reset_required) {
        saveAuth({
          token,
          role: "patient",
          patientId: null,
          needsPasswordReset: true,
          username,
        });
        router.push("/reset-password");
        return;
      }

      const meRes = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!meRes.ok) throw new Error("Failed to fetch user info");
      const me: MeResponse = await meRes.json();

      saveAuth({
        token,
        role: me.role,
        patientId: me.patient_id ?? null,
      });

      if (me.role === "patient") router.push("/patient");
      else if (me.role === "doctor") router.push("/doctor");
      else if (me.role === "lab_tech" || me.role === "lab technician") router.push("/lab");
      else if (me.role === "admin") router.push("/admin");
      else throw new Error(`Unknown role: ${me.role}`);

    } catch (err: any) {
      setError(err.message ?? "Login failed");
    } finally {
      setLoading(false);
    }
  }

  const team = [
    { name: "Bagavathi Sivakumar", role: "Project guide", gender: "male", fact: "Specializes in developing proprietary RAG architectures for clinical datasets." },
    { name: "KrishnaPriya", role: "Project co-guide", gender: "female", fact: "Has curated over 50,000+ medical records for model training accuracy." },
    { name: "Kaniska", role: "CB.EN.U4CSE22522", gender: "female", fact: "Architected the zero-latency API mesh that powers this platform." },
    { name: "Shreya", role: "CB.EN.U4CSE22544", gender: "female", fact: "Focused on reducing cognitive load for medical practitioners." },
    { name: "Srinidhi", role: "CB.EN.U4CSE22546", gender: "female", fact: "Expert in vector database optimization and multimodal logic." },
    { name: "Sudhakar", role: "CB.EN.U4CSE22550", gender: "male", fact: "Ensures all data pipelines meet HIPAA and AES-256 standards." },
  ];

  return (
    <div className="min-h-screen w-full bg-[#f4f7f9] text-slate-900 selection:bg-teal-500/30 overflow-hidden relative flex flex-col font-sans">
      
      {/* 1. MEDICAL BACKGROUND */}
      <div className="fixed inset-0 z-0 opacity-40 pointer-events-none">
        <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-teal-200/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] bg-blue-200/40 rounded-full blur-[100px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:24px_24px]" />
      </div>

      {/* REFINED RECTANGULAR HEADER (Based on Reference Size) */}
      <div className="relative z-50 w-full p-8 pointer-events-none">
        <div
          className="absolute top-8 left-8 pointer-events-auto cursor-pointer transition-all hover:opacity-80 active:scale-95"
          onClick={() => setShowInfo(true)}
        >
          <img
            src="/g.png"
            alt="Amrita Logo"
            className="h-20 w-auto object-contain mix-blend-multiply contrast-125"
          />
        </div>

        <div className="absolute top-8 right-8 flex flex-col items-end gap-1 pointer-events-auto">
            <div className="flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse" />
                <span className="text-[9px] font-black uppercase tracking-widest text-teal-600">Secure Network Active</span>
            </div>
            <span className="text-[11px] font-mono font-bold text-slate-600">
              {time.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()} {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>
      
      </div>

      {/* MAIN CONTENT: BALANCED CENTERING */}
      <main className="relative z-10 flex-1 grid lg:grid-cols-2 gap-12 p-8 lg:p-16 items-center">
        
        {/* LEFT PANEL: CONTEXTUAL INFO */}
        <div className="space-y-6 lg:pl-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-teal-50 text-teal-700 text-[10px] font-bold uppercase tracking-wider border border-teal-100">
            Next-Gen Multimodal AI 
          </div>
          
          <h1 className="text-5xl lg:text-7xl font-bold text-slate-900 leading-tight tracking-tight">
            Context-Aware <br /> 
            <span className="text-teal-600">Healthcare.</span>
          </h1>

          <p className="text-slate-500 text-lg max-w-lg leading-relaxed">
            Synthesizing complex clinical data through secure RAG architecture to empower medical professionals with real-time insights.
          </p>

          {/* CREATIVE FEATURE: LIVE EKG WAVE */}
          <div className="pt-6">
             <div className="w-full max-w-xs h-12 bg-white rounded-xl border border-slate-100 flex items-center px-4 overflow-hidden relative group">
                <div className="absolute inset-y-0 left-0 w-full flex items-center opacity-30">
                   <svg className="w-full h-8" viewBox="0 0 100 20">
                      <polyline fill="none" stroke="#0d9488" strokeWidth="0.5" points="0,10 20,10 25,2 30,18 35,10 50,10 55,2 60,18 65,10 80,10 100,10" className="animate-[dash_2s_linear_infinite]" strokeDasharray="100" strokeDashoffset="100" />
                   </svg>
                </div>
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-widest relative z-10">Diagnostic Feed Active</span>
             </div>
          </div>
        </div>

        {/* RIGHT PANEL: CENTERED LOGIN PAD */}
        <div className="flex justify-center">
          <div className="w-full max-w-md bg-white border border-slate-200/60 p-10 rounded-[2.5rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.08)]">
            <div className="mb-10 text-center">
              <h2 className="text-3xl font-bold text-slate-900 tracking-tight">System Login</h2>
              <p className="text-slate-500 text-sm mt-2 font-medium">Please enter your clinical credentials</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest ml-1">Identifier</label>
                <div className="relative group">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-teal-600 transition-colors">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-12 pr-5 py-4 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:bg-white focus:border-teal-500 transition-all placeholder:text-slate-300"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest ml-1">Access Hash</label>
                <div className="relative group">
                   <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-teal-600 transition-colors">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-50 border border-slate-100 rounded-2xl pl-12 pr-5 py-4 text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:bg-white focus:border-teal-500 transition-all placeholder:text-slate-300"
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2 animate-bounce">
                  <div className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" /> {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full group relative flex items-center justify-center gap-3 bg-slate-900 hover:bg-teal-600 text-white font-bold py-5 rounded-2xl transition-all duration-300 shadow-xl shadow-slate-200 hover:shadow-teal-500/30 active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? (
                  <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Begin Session</span>
                    <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* 3. FOOTER: HEALTH CARE + AI DESIGN */}
      <footer className="relative z-20 p-8 border-t border-slate-200/60 bg-white/50 backdrop-blur-sm flex justify-center items-center overflow-hidden">
        <div className="flex gap-16 opacity-30 items-center animate-pulse">
           <svg className="w-6 h-6 text-teal-600" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
           <div className="h-[2px] w-24 bg-gradient-to-r from-teal-600 to-transparent"></div>
           <svg className="w-6 h-6 text-slate-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
           <div className="h-[2px] w-24 bg-gradient-to-l from-teal-600 to-transparent"></div>
           <svg className="w-6 h-6 text-teal-600" fill="currentColor" viewBox="0 0 24 24"><path d="M9 11h2V9h2v2h2v2h-2v2h-2v-2H9v-2zM21 2H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h7l-2 3v1h8v-1l-2-3h7c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>
        </div>
      </footer>

      {/* OVERLAY SECTION: WELCOME, FEATURES & CONTRIBUTORS */}
      {showInfo && (
        <div className="fixed inset-0 z-[100] bg-white overflow-y-auto font-sans animate-in slide-in-from-bottom-5 duration-500">
          <button 
            onClick={() => setShowInfo(false)}
            className="fixed top-8 right-8 z-[110] bg-slate-900 text-white p-3 rounded-full hover:bg-teal-600 transition-colors shadow-xl"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>

          {/* Welcome Message */}
          <section className="min-h-screen flex flex-col items-center justify-center p-8 bg-[radial-gradient(circle_at_top_left,#f0fdfa,transparent)]">
            <div className="max-w-5xl text-center space-y-10">

              <span className="text-teal-600 font-black tracking-[0.3em] uppercase text-xs">
                LLM-RAG Multimodal Healthcare Agent
              </span>

              <h2 className="text-6xl font-black text-slate-900 leading-tight">
                Empowering Modern Medicine through{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-blue-600">
                  Generative Intelligence
                </span>
              </h2>

              <p className="text-xl text-slate-500 max-w-3xl mx-auto leading-relaxed italic">
                A clinically-oriented AI assistant that unifies reports, labs, imaging, 
                and voice inputs into a single decision-support system powered by 
                Multimodal LLMs and Retrieval-Augmented Generation (RAG).
              </p>


              {/* KEY FEATURES GRID */}
              <div className="grid md:grid-cols-3 gap-6 pt-6 text-left">

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                  <h4 className="font-bold text-teal-600 mb-2">Dual Clinical Summaries</h4>
                  <p className="text-sm text-slate-500">
                    Produces physician-level clinical summaries and patient-friendly explanations, ensuring clarity across expertise levels.

                  </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                  <h4 className="font-bold text-teal-600 mb-2">Multimodal Intelligence</h4>
                  <p className="text-sm text-slate-500">
                    Fuses EHR text, laboratory values, medical imaging, and speech into a unified reasoning pipeline.

                  </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                  <h4 className="font-bold text-teal-600 mb-2">Health Analytics</h4>
                  <p className="text-sm text-slate-500">
                    Tracks lab trends, flags abnormalities, and generates patient-specific risk indicators for early intervention.

                  </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                  <h4 className="font-bold text-teal-600 mb-2">Multilingual Q&A</h4>
                  <p className="text-sm text-slate-500">
                    Context-aware chatbot supporting Tamil, Hindi, Telugu, and English.

                  </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                  <h4 className="font-bold text-teal-600 mb-2">Privacy-First Offline AI</h4>
                  <p className="text-sm text-slate-500">
                    Runs on a fully offline architecture with local LLM inference and FAISS retrieval to protect patient data.

                  </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                  <h4 className="font-bold text-teal-600 mb-2">Secure Role-Based Access</h4>
                  <p className="text-sm text-slate-500">
                    Implements JWT authentication and RBAC for controlled access across clinical roles.

                  </p>
                </div>

              </div>

              {/* TECH STACK */}
              <div className="pt-10">
                <h3 className="font-black text-slate-700 uppercase tracking-widest text-sm mb-4">
                  AI & Infrastructure Stack

                </h3>

                <div className="flex flex-wrap justify-center gap-3 text-xs font-bold">
                  {[
                    "Ollama LLaMA-3",
                    "TranslateGemma",
                    "FAISS Vector DB",
                    "MiniLM Embeddings",
                    "CLIP / MedCLIP",
                    "FastAPI Backend",
                    "JWT Security",
                    "Recharts Analytics",
                    "Offline Speech-to-Text",
                    "Text-to-Speech"
                  ].map((tech, i) => (
                    <span key={i} className="px-4 py-2 bg-teal-50 text-teal-700 rounded-full">
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="animate-bounce pt-8 text-slate-300">
                <svg className="w-6 h-6 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                </svg>
              </div>

            </div>
          </section>


          

          {/* Features Section */}
          <section className="py-32 px-8 bg-slate-50">
            <div className="max-w-6xl mx-auto">
              <h3 className="text-3xl font-black text-slate-900 mb-20 text-center uppercase tracking-tighter">System Capabilities</h3>
              <div className="grid md:grid-cols-3 gap-12">
                 {[
                   { title: "RAG Analysis", desc: "Evidence-grounded extraction of findings from clinical narratives and discharge reports." },
                   { title: "Multimodal Processing", desc: "Aligns longitudinal lab data with diagnostic imaging for cross-modal reasoning."},
                   { title: "End-to-End Sync", desc: "AES-256 secured synchronization across distributed clinical nodes."},
                   { title: "AI Risk Alerts", desc: "Continuously evaluates patient data to surface early clinical warning signals."},
                   { title: "Clinical Summarizer", desc: "Condenses lengthy reports into structured, clinically relevant summaries."},
                   { title: "Voice-to-Clinical Notes", desc:"Transforms spoken input into structured clinical documentation and audio summaries."}
                 ].map((feat, i) => (
                   <div key={i} className="group bg-white p-8 rounded-[2rem] shadow-sm border border-slate-100 hover:shadow-2xl hover:-translate-y-2 transition-all duration-500">
                      <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-4xl mb-6 group-hover:bg-teal-600 transition-colors group-hover:animate-bounce">{feat.img}</div>
                      <h4 className="text-xl font-bold text-slate-900 mb-3">{feat.title}</h4>
                      <p className="text-slate-500 leading-relaxed">{feat.desc}</p>
                   </div>
                 ))}
              </div>
            </div>
          </section>


          <section className="py-24 px-8 bg-gradient-to-b from-white to-slate-50">
            <div className="max-w-4xl mx-auto text-center space-y-6">
              <h3 className="text-3xl font-black text-slate-900">
                Why This Matters
              </h3>

              <p className="text-slate-600 leading-relaxed">
                Nearly 80% of healthcare data exists in unstructured formats, limiting its clinical utility. 
                Our system converts fragmented multimodal data into an interpretable AI assistant that supports faster decisions, safer care delivery, and reduced clinician workload.

              </p>
            </div>
          </section>


          {/* Contributors Section */}
          <section className="py-32 px-8">
            <div className="max-w-5xl mx-auto">
              <h3 className="text-3xl font-black text-slate-900 mb-20 text-center uppercase tracking-tighter">Contributor Ledger</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-8">
                {team.map((member, i) => (
                  <div 
                    key={i} 
                    onClick={() => setSelectedMember(member)}
                    className="flex flex-col items-center group cursor-pointer"
                  >
                    <div className={`w-24 h-24 rounded-[2rem] flex items-center justify-center text-3xl transition-all duration-500 shadow-lg group-hover:rotate-12 group-hover:scale-110 ${member.gender === 'male' ? 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white' : 'bg-pink-50 text-pink-600 group-hover:bg-pink-600 group-hover:text-white'}`}>
                      {member.gender === 'male' ? '👨‍⚕️' : '👩‍⚕️'}
                    </div>
                    <span className="mt-4 font-bold text-slate-900">{member.name}</span>
                    <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">{member.role}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <footer className="py-12 bg-slate-900 text-slate-500 text-center text-[10px] font-black uppercase tracking-[0.4em]">
             Authorized Project Contribution Registry • 2026
          </footer>
        </div>
      )}

      {/* Contributor Popup Modal */}
      {selectedMember && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in zoom-in duration-300">
           <div className="bg-white max-w-xs w-full rounded-[2rem] p-6 shadow-2xl relative overflow-hidden">
              <div className={`absolute top-0 left-0 w-full h-2 ${selectedMember.gender === 'male' ? 'bg-blue-600' : 'bg-pink-600'}`} />
              <button onClick={() => setSelectedMember(null)} className="absolute top-6 right-6 text-slate-400 hover:text-slate-900 transition-colors"><svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button>
              <div className="text-center">
                 <div className="text-4xl mb-6">{selectedMember.gender === 'male' ? '👨‍⚕️' : '👩‍⚕️'}</div>
                 <h4 className="text-xl font-black text-slate-900 tracking-tight">{selectedMember.name}</h4>
                 <p className="text-teal-600 font-bold text-xs uppercase tracking-widest mt-1">{selectedMember.role}</p>
                 <div className="mt-5 bg-slate-50 p-4 rounded-2xl border border-slate-100 italic text-slate-600 text-sm">
                   "{selectedMember.fact}"
                 </div>
              </div>
           </div>
        </div>
      )}

      <style jsx global>{`
        @keyframes dash { to { stroke-dashoffset: 0; } }
      `}</style>
    </div>
  );
}