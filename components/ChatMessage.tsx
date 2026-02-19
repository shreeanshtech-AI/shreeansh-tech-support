
import React from 'react';
import { Message, Sender } from '../types';
import { motion } from 'motion/react';
import { Bot, User, FileText, Clock, CheckCircle2 } from 'lucide-react';

interface ChatMessageProps {
  message: Message;
}

const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const isAi = message.sender === Sender.AI;
  
  const formatText = (text: string) => {
    return text.split('\n').map((line, i) => {
      let formattedLine = line;
      formattedLine = formattedLine.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-slate-950">$1</strong>');
      if (line.trim().startsWith('•') || line.trim().startsWith('-')) {
        return <li key={i} className="ml-4 list-disc mb-1 text-slate-700" dangerouslySetInnerHTML={{ __html: formattedLine }} />;
      }
      return <p key={i} className="mb-2 leading-relaxed text-slate-800" dangerouslySetInnerHTML={{ __html: formattedLine }} />;
    });
  };

  if (message.isLeadSummary) {
    const lines = message.text.split('\n').filter(l => l.includes(':'));
    return (
      <motion.div 
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="flex w-full mb-8 justify-start"
      >
        <div className="bg-white border border-slate-100 rounded-3xl shadow-xl shadow-slate-200/50 overflow-hidden w-full max-w-[95%]">
          <div className="bg-slate-900 px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileText className="text-white w-5 h-5" />
              <span className="text-[11px] font-black text-white tracking-[0.2em] uppercase">Solution Briefing</span>
            </div>
            <div className="bg-white/10 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-white border border-white/20 flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3" />
              CONFIRMED
            </div>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 gap-y-5 gap-x-4">
              {lines.map((line, idx) => {
                const [key, val] = line.split(':');
                if (!val) return null;
                return (
                  <div key={idx} className="flex flex-col gap-1">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{key.replace('LEAD SUMMARY', '').trim()}</span>
                    <span className="text-[15px] font-bold text-slate-900 truncate">{val.trim()}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-bold tracking-tight">REF: {message.id.slice(-8).toUpperCase()}</span>
              <div className="flex gap-1.5">
                <div className="w-2 h-2 rounded-full bg-slate-100"></div>
                <div className="w-2 h-2 rounded-full bg-slate-300"></div>
                <div className="w-2 h-2 rounded-full bg-slate-900"></div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: isAi ? -20 : 20, y: 10 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className={`flex w-full mb-6 ${isAi ? 'justify-start' : 'justify-end'}`}
    >
      <div className={`max-w-[88%] ${isAi ? 'flex flex-row items-end gap-3' : ''}`}>
        {isAi && (
          <div className="flex-shrink-0 mb-1 relative">
            <div className="h-10 w-10 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-900 shadow-sm border border-slate-200">
              <Bot className="w-6 h-6" />
            </div>
          </div>
        )}
        
        <div className="flex flex-col">
          {isAi && (
            <div className="flex items-center gap-2 ml-1 mb-1.5">
              <span className="text-[11px] font-black text-slate-900 uppercase tracking-tight">Pro Consultant</span>
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
            </div>
          )}
          <div className={`px-5 py-4 shadow-sm text-[15px] leading-relaxed transition-all ${
            isAi 
              ? 'bg-white text-slate-900 rounded-3xl rounded-bl-none border border-slate-100 shadow-slate-200/50' 
              : 'bg-slate-900 text-white rounded-3xl rounded-br-none font-medium shadow-slate-900/20'
          }`}>
            <div className="prose prose-sm max-w-none prose-slate">{formatText(message.text)}</div>
            
            <div className={`text-[10px] mt-3 font-bold flex items-center gap-1.5 ${isAi ? 'text-slate-400' : 'text-slate-400'}`}>
              <Clock className="w-3 h-3" />
              {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default ChatMessage;
