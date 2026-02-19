
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { Message, Sender } from './types';
import { SYSTEM_INSTRUCTION, SHREEANSH_SERVICES } from './constants';
import ChatMessage from './components/ChatMessage';
import { geminiService } from './services/geminiService';
import { decodeBase64, decodeAudioData, createPcmBlob } from './utils/audioUtils';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mic, 
  Send, 
  Menu, 
  X, 
  Cpu, 
  Rocket, 
  Shield, 
  Layers, 
  ArrowUp, 
  PhoneOff, 
  Mail,
  ChevronRight,
  Sparkles,
  Code,
  Bot,
  Globe
} from 'lucide-react';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState<string>('');
  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(false);
  const [isVoiceConnecting, setIsVoiceConnecting] = useState<boolean>(false);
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
    if (isVoiceActive || isVoiceConnecting) return;
    
    setIsVoiceConnecting(true);
    try {
      const apiKey = process.env.API_KEY || '';
      if (!apiKey) {
        alert('API Key missing. Please configure your environment variables.');
        setIsVoiceConnecting(false);
        return;
      }

      const ai = new GoogleGenAI({ apiKey });
      
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      
      const outCtx = audioContextRef.current;
      if (outCtx.state === 'suspended') {
        await outCtx.resume();
      }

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
            setIsVoiceConnecting(false);
            setIsVoiceActive(true);
            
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

            const parts = message.serverContent?.modelTurn?.parts;
            if (parts) {
              for (const part of parts) {
                if (part.inlineData?.data) {
                  const audioData = part.inlineData.data;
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
              }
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
          onclose: () => {
            setIsVoiceActive(false);
            setIsVoiceConnecting(false);
          },
          onerror: (err) => {
            console.error('Live Session Error Callback:', err);
            setIsVoiceActive(false);
            setIsVoiceConnecting(false);
          }
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error('Voice Session Error:', err);
      setIsVoiceConnecting(false);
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
    <div className="mobile-container">
      <header className="glass-panel sticky top-0 z-30 px-6 py-4 flex items-center justify-between border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-slate-900 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-slate-200 active:scale-95 transition-transform cursor-pointer border border-white/10">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-[15px] font-black text-slate-900 tracking-tight leading-none">ShreeanshTech</h1>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-[10px] font-black text-slate-400 tracking-widest uppercase">Consultant Online</span>
            </div>
          </div>
        </div>
        <button 
          onClick={() => setIsSidebarOpen(true)}
          className="w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-indigo-700 hover:border-indigo-200 transition-all active:scale-90 shadow-sm"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-6 custom-scrollbar bg-slate-50/50">
        <AnimatePresence mode="popLayout">
          {messages.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="h-full flex flex-col items-center justify-center text-center p-6"
            >
              <div className="w-24 h-24 bg-white rounded-[32px] flex items-center justify-center text-slate-900 mb-8 shadow-xl shadow-slate-200 border border-slate-100 animate-float relative">
                <Rocket className="w-10 h-10" />
                <Sparkles className="absolute -top-2 -right-2 text-amber-400 w-6 h-6 animate-pulse" />
              </div>
              <h2 className="text-2xl font-black text-slate-900 mb-3 tracking-tight">Accelerate Your Vision</h2>
              <p className="text-[14px] text-slate-500 max-w-[260px] font-bold leading-relaxed mb-10">
                Welcome to ShreeanshTech. How can our AI-powered strategic desk assist you today?
              </p>
              
              <button 
                onClick={() => { startVoiceSession().catch(console.error); }}
                disabled={isVoiceConnecting}
                className="w-full max-w-[300px] mb-6 py-5 bg-slate-900 text-white rounded-3xl font-black text-[15px] flex items-center justify-center gap-3 shadow-lg shadow-slate-200 active:scale-95 transition-all border-b-4 border-slate-950 disabled:opacity-70"
              >
                {isVoiceConnecting ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <Mic className="w-5 h-5" />
                )}
                {isVoiceConnecting ? 'CONNECTING...' : 'SPEAK WITH SUPPORT'}
              </button>

              <div className="w-full max-w-[300px] flex items-center gap-3 mb-6">
                <div className="h-[1px] flex-1 bg-slate-100"></div>
                <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">or inquire via text</span>
                <div className="h-[1px] flex-1 bg-slate-100"></div>
              </div>

              <div className="space-y-3 w-full max-w-[300px]">
                <button 
                  onClick={() => setInputValue("Analyze our cybersecurity posture")} 
                  className="w-full text-[13px] font-black py-4 px-6 bg-white border border-slate-200 rounded-2xl text-slate-800 shadow-sm hover:border-indigo-600 hover:bg-indigo-50/50 transition-all text-left flex items-center justify-between group"
                >
                  <span className="flex items-center gap-3">
                    <Shield className="w-4 h-4 text-indigo-700" /> Cyber Security Audit
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-700 transition-colors" />
                </button>
                <button 
                  onClick={() => setInputValue("Discuss custom ERP solutions")} 
                  className="w-full text-[13px] font-black py-4 px-6 bg-white border border-slate-200 rounded-2xl text-slate-800 shadow-sm hover:border-indigo-600 hover:bg-indigo-50/50 transition-all text-left flex items-center justify-between group"
                >
                  <span className="flex items-center gap-3">
                    <Layers className="w-4 h-4 text-indigo-700" /> Enterprise Solutioning
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-700 transition-colors" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-2">
          {messages.map(msg => <ChatMessage key={msg.id} message={msg} />)}
        </div>

        {isLoading && (
          <motion.div 
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-col gap-2 items-start ml-2 mb-8"
          >
            <div className="flex gap-1.5 items-center">
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]"></div>
            </div>
            <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Pro AI Analysis...</span>
          </motion.div>
        )}
        <div ref={chatEndRef} />
      </div>

      <AnimatePresence>
        {isVoiceActive && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 bg-indigo-950/98 backdrop-blur-2xl flex flex-col items-center justify-center text-white p-10"
          >
            <div className="absolute top-12 flex items-center gap-3">
               <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
               <span className="text-[11px] font-black uppercase tracking-[0.3em] text-slate-400">Live Conversation</span>
            </div>
            
            <div className="mb-20 flex items-end justify-center gap-1 h-12">
              {[...Array(5)].map((_, i) => (
                <motion.div 
                  key={i}
                  animate={{ height: [10, 40, 10] }}
                  transition={{ repeat: Infinity, duration: 1, delay: i * 0.15 }}
                  className="w-1.5 bg-slate-400 rounded-full"
                />
              ))}
            </div>

            <div className="relative mb-12">
              <div className="absolute inset-0 bg-slate-500 rounded-full blur-3xl opacity-10 animate-pulse"></div>
              <div className="w-32 h-32 bg-white/5 rounded-[40px] flex items-center justify-center border-2 border-white/10 relative z-10 shadow-2xl">
                <Mic className="w-10 h-10 text-white" />
              </div>
            </div>

            <h2 className="text-3xl font-black mb-4 tracking-tight">Voice Intel</h2>
            <p className="text-slate-400 text-center text-[15px] mb-20 max-w-[240px] font-bold leading-relaxed">Our AI is listening to your strategic requirements. Speak clearly.</p>
            
            <button 
              onClick={stopVoiceSession}
              className="px-12 py-5 bg-white text-slate-900 rounded-3xl font-black text-[16px] flex items-center gap-3 transition-all active:scale-95 shadow-xl border border-slate-100"
            >
              <PhoneOff className="w-5 h-5" />
              DISCONNECT
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="bg-white border-t border-slate-200/50 p-5 pb-8 shadow-[0_-10px_40px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => { startVoiceSession().catch(console.error); }}
            disabled={isVoiceConnecting}
            className={`w-14 h-14 rounded-2xl border flex items-center justify-center flex-shrink-0 active:scale-90 transition-all shadow-sm ${
              isVoiceConnecting ? 'bg-slate-50 border-slate-100 text-slate-300' : 'bg-white border-slate-200 text-indigo-700 hover:bg-indigo-50 hover:border-indigo-600'
            }`}
          >
            {isVoiceConnecting ? (
              <div className="w-5 h-5 border-2 border-slate-200 border-t-indigo-700 rounded-full animate-spin"></div>
            ) : (
              <Mic className="w-6 h-6" />
            )}
          </button>
          <form onSubmit={handleSendMessage} className="flex-1 flex gap-2">
            <input 
              type="text"
              value={inputValue}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInputValue(e.target.value)}
              placeholder="Inquire with Pro AI..."
              className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-6 py-4 text-[15px] focus:ring-4 focus:ring-indigo-500/5 focus:border-indigo-700 transition-all outline-none font-bold text-slate-900 placeholder:text-slate-400"
              disabled={isLoading}
            />
            <button 
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center disabled:opacity-50 disabled:bg-slate-200 transition-all active:scale-95 shadow-lg shadow-slate-200"
            >
              <Send className="w-6 h-6" />
            </button>
          </form>
        </div>
      </footer>

      <AnimatePresence>
        {isSidebarOpen && (
          <div className="fixed inset-0 z-50">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" 
              onClick={() => setIsSidebarOpen(false)} 
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 bottom-0 w-[85%] max-w-sm bg-white shadow-2xl flex flex-col"
            >
              <div className="p-8 h-full flex flex-col">
                <div className="flex items-center justify-between mb-10">
                  <div className="flex flex-col">
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">Portfolio</h2>
                    <span className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">Our Expertise</span>
                  </div>
                  <button onClick={() => setIsSidebarOpen(false)} className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-800 hover:bg-slate-200 transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-4 custom-scrollbar pr-2">
                  {SHREEANSH_SERVICES.map(service => (
                    <div key={service.id} className="group p-5 bg-white border border-slate-100 rounded-3xl hover:border-indigo-600 hover:shadow-xl hover:shadow-indigo-500/5 transition-all">
                      <div className="flex items-center gap-4 mb-4">
                        <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-900 border border-slate-100 group-hover:bg-slate-900 group-hover:text-white transition-all">
                          {service.id === 'cyber' && <Shield className="w-6 h-6" />}
                          {service.id === 'software' && <Code className="w-6 h-6" />}
                          {service.id === 'ai' && <Bot className="w-6 h-6" />}
                          {service.id === 'web' && <Globe className="w-6 h-6" />}
                        </div>
                        <h3 className="font-black text-slate-900 tracking-tight leading-tight">{service.title}</h3>
                      </div>
                      <p className="text-[12px] text-slate-600 mb-5 leading-relaxed font-bold">{service.description}</p>
                      <div className="flex flex-wrap gap-2">
                        {service.features.map((f, i) => (
                          <span key={i} className="text-[10px] font-black px-3 py-1.5 bg-slate-50 border border-slate-100 text-slate-500 rounded-xl group-hover:border-indigo-200 transition-colors uppercase tracking-wider">
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <a 
                  href="mailto:info@shreeanshtech.com"
                  className="mt-8 p-6 bg-slate-900 rounded-[32px] text-white flex items-center justify-between shadow-xl border border-slate-800 hover:bg-slate-800 transition-colors group"
                >
                  <div>
                    <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1">HQ Desk</p>
                    <p className="text-[14px] font-black">info@shreeanshtech.com</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-white group-hover:bg-white group-hover:text-slate-900 transition-all shadow-lg border border-white/20">
                    <Mail className="w-5 h-5" />
                  </div>
                </a>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
