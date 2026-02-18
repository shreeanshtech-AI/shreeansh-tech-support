
import React from 'react';
import { Message, Sender } from '../types';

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
        return <li key={i} className="ml-4 list-disc mb-1" dangerouslySetInnerHTML={{ __html: formattedLine }} />;
      }
      return <p key={i} className="mb-2 leading-relaxed" dangerouslySetInnerHTML={{ __html: formattedLine }} />;
    });
  };

  if (message.isLeadSummary) {
    const lines = message.text.split('\n').filter(l => l.includes(':'));
    return (
      <div className="flex w-full mb-6 justify-start animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="bg-white border border-indigo-200 rounded-[24px] shadow-xl shadow-indigo-500/10 overflow-hidden w-full max-w-[95%]">
          <div className="bg-indigo-700 px-5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <i className="fas fa-file-invoice text-white text-sm"></i>
              <span className="text-[10px] font-extrabold text-white tracking-[0.2em] uppercase">Solution Briefing</span>
            </div>
            <div className="bg-white/25 px-2 py-0.5 rounded text-[9px] font-bold text-white border border-white/20">CONFIRMED</div>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-2 gap-y-4 gap-x-2">
              {lines.map((line, idx) => {
                const [key, val] = line.split(':');
                if (!val) return null;
                return (
                  <div key={idx} className="flex flex-col">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">{key.replace('LEAD SUMMARY', '').trim()}</span>
                    <span className="text-sm font-bold text-slate-900 truncate">{val.trim()}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Ref ID: {message.id.slice(-6)}</span>
              <div className="flex gap-1">
                <div className="w-2 h-2 rounded-full bg-indigo-200"></div>
                <div className="w-2 h-2 rounded-full bg-indigo-400"></div>
                <div className="w-2 h-2 rounded-full bg-indigo-700"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex w-full mb-6 ${isAi ? 'justify-start' : 'justify-end animate-in slide-in-from-right-4 fade-in duration-300'}`}>
      <div className={`max-w-[85%] ${isAi ? 'flex flex-row items-end gap-3' : ''}`}>
        {isAi && (
          <div className="flex-shrink-0 mb-1 relative">
            <div className="h-9 w-9 rounded-full bg-indigo-700 flex items-center justify-center text-white text-[14px] shadow-lg voice-glow border-2 border-white">
              <i className="fas fa-microchip"></i>
            </div>
          </div>
        )}
        
        <div className="flex flex-col">
          {isAi && (
            <div className="flex items-center gap-1.5 ml-1 mb-1.5">
              <span className="text-[10px] font-extrabold text-indigo-800 uppercase tracking-tighter">Pro Consultant</span>
              <div className="h-2 w-2 rounded-full bg-indigo-600 animate-pulse"></div>
            </div>
          )}
          <div className={`px-5 py-4 shadow-md text-[14px] leading-relaxed transition-all ${
            isAi 
              ? 'bg-white text-slate-900 rounded-[22px] rounded-bl-none border border-slate-200 shadow-indigo-500/5' 
              : 'bg-indigo-700 text-white rounded-[22px] rounded-br-none font-medium shadow-indigo-900/20'
          }`}>
            <div className="prose prose-sm max-w-none prose-slate">{formatText(message.text)}</div>
            
            <div className={`text-[10px] mt-3 font-bold flex items-center gap-1.5 ${isAi ? 'text-slate-500' : 'text-indigo-100/90'}`}>
              <i className="far fa-clock"></i>
              {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatMessage;
