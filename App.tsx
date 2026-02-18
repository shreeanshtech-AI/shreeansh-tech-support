
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Message, Sender } from './types';
import { SYSTEM_INSTRUCTION, SHREEANSH_SERVICES } from './constants';
import ChatMessage from './components/ChatMessage';
import { geminiService } from './services/geminiService';
import { decodeBase64, decodeAudioData, createPcmBlob } from './utils/audioUtils';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState<string>('');
  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  
  const currentInputTranscription = useRef<string>('');
  const currentOutputTranscription = useRef<string>('');
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  const startVoiceSession = async () => {
    try {
      const apiKey = process.env.API_KEY || '';
      if (!apiKey) {
        alert('API Key missing. Please configure your Vercel Environment Variables.');
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      const outCtx = audioContextRef.current;
      const inCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          systemInstruction: SYSTEM_INSTRUCTION,
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            const source = inCtx.createMediaStreamSource(stream);
            const scriptProcessor = inCtx.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createPcmBlob(inputData);
              sessionPromise.then(session => {
                if (session) session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inCtx.destination);
          },
          onmessage: async (message: any) => {
            if (message.serverContent?.inputTranscription) {
              currentInputTranscription.current += (message.serverContent.inputTranscription.text || '');
            }
            if (message.serverContent?.outputTranscription) {
              currentOutputTranscription.current += (message.serverContent.outputTranscription.text || '');
            }

            const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData) {
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outCtx.currentTime);
              const buffer = await decodeAudioData(decodeBase64(audioData), outCtx, 24000, 1);
              const source = outCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(outCtx.destination);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }

            if (message.serverContent?.turnComplete) {
              if (currentInputTranscription.current) {
                const text = currentInputTranscription.current;
                setMessages(prev => [...prev, {
                  id: `v-in-${Date.now()}`,
                  sender: Sender.USER,
                  text,
                  timestamp: new Date()
                }]);
                currentInputTranscription.current = '';
              }
              if (currentOutputTranscription.current) {
                const text = currentOutputTranscription.current;
                setMessages(prev => [...prev, {
                  id: `v-out-${Date.now()}`,
                  sender: Sender.AI,
                  text,
                  timestamp: new Date()
                }]);
                currentOutputTranscription.current = '';
              }
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => {
                try { s.stop(); } catch(e) {}
              });
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onclose: () => setIsVoiceActive(false),
          onerror: () => setIsVoiceActive(false)
        }
      });

      sessionRef.current = await sessionPromise;
      setIsVoiceActive(true);
    } catch (err) {
      console.error('Voice Session Error:', err);
      alert('Could not establish voice connection. Please check your microphone permissions.');
    }
  };

  const stopVoiceSession = () => {
    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch(e) {}
    }
    setIsVoiceActive(false);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputValue.trim() || isLoading) return;

    const currentInput = inputValue;
    const userMsg: Message = { id: Date.now().toString(), sender: Sender.USER, text: currentInput, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      const history = messages.map(m => ({
        role: m.sender === Sender.AI ? 'model' : 'user',
        parts: [{ text: m.text }]
      }));
      const aiText = await geminiService.sendMessage(history, currentInput);
      const aiMsg: Message = { 
        id: (Date.now() + 1).toString(), 
        sender: Sender.AI, 
        text: aiText, 
        timestamp: new Date(), 
        isLeadSummary: aiText.includes('LEAD SUMMARY') 
      };
      setMessages(prev => [...prev, aiMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="app-container">
      <header className="glass sticky top-0 z-30 px-6 py-5 flex items-center justify-between border-b-2 border-slate-200">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-indigo-700 rounded-[14px] flex items-center justify-center text-white shadow-xl active:scale-95 transition-transform cursor-pointer border-2 border-white/20">
            <i className="fas fa-microchip text-lg"></i>
          </div>
          <div>
            <h1 className="text-[16px] font-extrabold text-slate-900 tracking-tight">ShreeanshTech</h1>
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
              </span>
              <span className="text-[11px] font-bold text-slate-700 tracking-widest uppercase">Consultant Online</span>
            </div>
          </div>
        </div>
        <button 
          onClick={() => setIsSidebarOpen(true)}
          className="w-11 h-11 rounded-full bg-white border-2 border-slate-200 flex items-center justify-center text-slate-700 hover:text-indigo-700 hover:border-indigo-200 transition-all active:scale-90 shadow-sm"
        >
          <i className="fas fa-bars-staggered text-sm"></i>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-8 custom-scrollbar bg-slate-50">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center p-8">
            <div className="w-24 h-24 bg-white rounded-[32px] flex items-center justify-center text-indigo-700 mb-8 shadow-2xl border border-slate-100 floating">
              <i className="fas fa-rocket-launch text-4xl"></i>
              <i className="fas fa-sparkles absolute -top-2 -right-2 text-yellow-500 text-xl animate-pulse"></i>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-950 mb-4 tracking-tight">Accelerate Your Vision</h2>
            <p className="text-[15px] text-slate-700 max-w-[260px] font-medium leading-relaxed mb-8">
              Welcome to ShreeanshTech. How can our AI-powered strategic desk assist you today?
            </p>
            
            <button 
              onClick={() => { startVoiceSession().catch(console.error); }}
              className="w-full max-w-[320px] mb-6 py-5 bg-indigo-700 text-white rounded-[20px] font-black text-sm flex items-center justify-center gap-4 shadow-xl shadow-indigo-900/20 active:scale-95 transition-all border-b-4 border-indigo-900"
            >
              <i className="fas fa-microphone-lines text-lg"></i>
              SPEAK WITH SUPPORT
            </button>

            <div className="w-full max-w-[320px] flex items-center gap-3 mb-6">
              <div className="h-[1px] flex-1 bg-slate-200"></div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">or inquire via text</span>
              <div className="h-[1px] flex-1 bg-slate-200"></div>
            </div>

            <div className="space-y-4 w-full max-w-[320px]">
              <button 
                onClick={() => setInputValue("Analyze our cybersecurity posture")} 
                className="w-full text-sm font-bold py-4.5 px-6 bg-white border-2 border-slate-200 rounded-2xl text-slate-800 shadow-sm hover:border-indigo-600 hover:bg-indigo-50/50 transition-all text-left flex items-center justify-between group"
              >
                <span className="flex items-center gap-3">
                  <i className="fas fa-shield-halved text-indigo-700"></i> Cyber Security Audit
                </span>
                <i className="fas fa-chevron-right text-slate-400 group-hover:text-indigo-700 transition-colors"></i>
              </button>
              <button 
                onClick={() => setInputValue("Discuss custom ERP solutions")} 
                className="w-full text-sm font-bold py-4.5 px-6 bg-white border-2 border-slate-200 rounded-2xl text-slate-800 shadow-sm hover:border-indigo-600 hover:bg-indigo-50/50 transition-all text-left flex items-center justify-between group"
              >
                <span className="flex items-center gap-3">
                  <i className="fas fa-layer-group text-indigo-700"></i> Enterprise Solutioning
                </span>
                <i className="fas fa-chevron-right text-slate-400 group-hover:text-indigo-700 transition-colors"></i>
              </button>
            </div>
          </div>
        )}
        {messages.map(msg => <ChatMessage key={msg.id} message={msg} />)}
        {isLoading && (
          <div className="flex flex-col gap-2 items-start ml-2 mb-6">
            <div className="flex gap-1.5 items-center">
              <div className="w-2 h-2 bg-indigo-700 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-indigo-700 rounded-full animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-2 h-2 bg-indigo-700 rounded-full animate-bounce [animation-delay:0.4s]"></div>
            </div>
            <span className="text-[11px] font-extrabold text-slate-600 uppercase tracking-widest">Pro AI Analysis...</span>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {isVoiceActive && (
        <div className="absolute inset-0 z-40 bg-indigo-950/98 backdrop-blur-xl flex flex-col items-center justify-center text-white p-10 animate-in fade-in zoom-in-95 duration-500">
          <div className="absolute top-8 flex items-center gap-2">
             <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
             <span className="text-[10px] font-black uppercase tracking-[0.3em]">Live Conversation</span>
          </div>
          <div className="mb-16 flex items-center justify-center">
            <div className="wave bg-white"></div>
            <div className="wave bg-white"></div>
            <div className="wave bg-white"></div>
            <div className="wave bg-white"></div>
            <div className="wave bg-white"></div>
          </div>
          <div className="relative mb-12">
            <div className="absolute inset-0 bg-indigo-500 rounded-full blur-3xl opacity-30 animate-pulse"></div>
            <div className="w-28 h-28 bg-white/10 rounded-full flex items-center justify-center border-2 border-white/30 relative z-10 voice-glow">
              <i className="fas fa-microphone-lines text-4xl text-white"></i>
            </div>
          </div>
          <h2 className="text-3xl font-extrabold mb-4 tracking-tight">Voice Intel</h2>
          <p className="text-indigo-100 text-center text-sm mb-16 max-w-[220px] font-bold leading-relaxed">Our AI is listening to your strategic requirements. Speak clearly.</p>
          <button 
            onClick={stopVoiceSession}
            className="px-12 py-5 bg-white text-indigo-900 rounded-full font-extrabold text-[15px] flex items-center gap-3 transition-all active:scale-95 shadow-2xl border-2 border-indigo-200"
          >
            <i className="fas fa-phone-slash"></i>
            DISCONNECT
          </button>
        </div>
      )}

      <footer className="bg-white border-t-2 border-slate-200 p-5 pb-10 shadow-[0_-10px_30px_rgba(0,0,0,0.05)]">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => { startVoiceSession().catch(console.error); }}
            className="w-14 h-14 rounded-[18px] bg-white border-2 border-slate-200 text-indigo-700 flex items-center justify-center flex-shrink-0 active:scale-90 transition-all hover:bg-indigo-50 hover:border-indigo-600 shadow-sm"
            aria-label="Start Voice Chat"
          >
            <i className="fas fa-microphone text-xl"></i>
          </button>
          <form onSubmit={handleSendMessage} className="flex-1 flex gap-3">
            <input 
              type="text"
              value={inputValue}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInputValue(e.target.value)}
              placeholder="Inquire with Pro AI..."
              className="flex-1 bg-slate-50 border-2 border-slate-200 rounded-[18px] px-6 py-4 text-[15px] focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-700 transition-all outline-none font-bold text-slate-900 placeholder:text-slate-500"
              disabled={isLoading}
            />
            <button 
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className="w-14 h-14 rounded-[18px] bg-indigo-700 text-white flex items-center justify-center disabled:opacity-50 disabled:bg-slate-300 transition-all active:scale-95 shadow-xl shadow-indigo-900/20 border-2 border-indigo-800"
              aria-label="Send Message"
            >
              <i className="fas fa-arrow-up text-lg"></i>
            </button>
          </form>
        </div>
      </footer>

      <div className={`fixed inset-0 z-50 transition-all duration-500 ${isSidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
        <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity" onClick={() => setIsSidebarOpen(false)} />
        <div className={`absolute right-0 top-0 bottom-0 w-[85%] max-w-sm bg-white shadow-2xl transition-transform duration-500 ease-out transform ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="p-8 h-full flex flex-col">
            <div className="flex items-center justify-between mb-12">
              <div className="flex flex-col">
                <h2 className="text-2xl font-extrabold text-slate-950 tracking-tight">Portfolio</h2>
                <span className="text-[11px] font-extrabold text-indigo-700 uppercase tracking-[0.2em]">Our Expertise</span>
              </div>
              <button onClick={() => setIsSidebarOpen(false)} className="w-11 h-11 rounded-full bg-slate-100 border-2 border-slate-200 flex items-center justify-center text-slate-800 hover:bg-slate-200 transition-colors">
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-6 custom-scrollbar pr-2">
              {SHREEANSH_SERVICES.map(service => (
                <div key={service.id} className="group p-5 bg-white border-2 border-slate-100 rounded-3xl hover:border-indigo-600 hover:shadow-xl hover:shadow-indigo-500/10 transition-all">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-700 shadow-sm border border-indigo-100 group-hover:bg-indigo-700 group-hover:text-white transition-all">
                      <i className={`fas ${service.icon} text-xl`}></i>
                    </div>
                    <h3 className="font-extrabold text-slate-900 tracking-tight leading-tight">{service.title}</h3>
                  </div>
                  <p className="text-[12px] text-slate-700 mb-5 leading-relaxed font-bold">{service.description}</p>
                  <div className="flex flex-wrap gap-2">
                    {service.features.map((f, i) => (
                      <span key={i} className="text-[10px] font-extrabold px-3 py-1.5 bg-slate-50 border-2 border-slate-100 text-slate-800 rounded-xl group-hover:border-indigo-200 transition-colors uppercase tracking-wider">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-8 p-6 bg-indigo-900 rounded-[32px] text-white flex items-center justify-between shadow-2xl border-2 border-indigo-700">
              <div>
                <p className="text-[11px] font-black text-indigo-200 uppercase tracking-widest mb-1">HQ Desk</p>
                <p className="text-[13px] font-extrabold">Inquire via Email</p>
              </div>
              <button className="w-12 h-12 rounded-full bg-white text-indigo-900 flex items-center justify-center hover:bg-indigo-100 transition-colors shadow-lg">
                <i className="fas fa-envelope text-lg"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
