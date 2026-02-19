
import React, { useState } from 'react';
import { ServiceInfo } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, ChevronUp, Shield, Code, Bot, Globe, Sparkles } from 'lucide-react';

interface ServiceCardProps {
  service: ServiceInfo;
}

const ServiceCard: React.FC<ServiceCardProps> = ({ service }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'fa-shield-halved': return <Shield className="w-5 h-5" />;
      case 'fa-code': return <Code className="w-5 h-5" />;
      case 'fa-robot': return <Bot className="w-5 h-5" />;
      case 'fa-globe': return <Globe className="w-5 h-5" />;
      default: return <Sparkles className="w-5 h-5" />;
    }
  };

  return (
    <motion.div 
      layout
      className="bg-white border border-slate-100 p-5 rounded-3xl shadow-sm hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300"
    >
      <div className="flex items-center gap-4 mb-3">
        <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-900 border border-slate-100">
          {getIcon(service.icon)}
        </div>
        <h3 className="font-black text-slate-900 text-[15px] tracking-tight leading-tight">{service.title}</h3>
      </div>
      <p className="text-[13px] text-slate-600 mb-4 leading-relaxed font-medium">{service.description}</p>
      
      <div className="flex flex-wrap gap-2 mb-4">
        {service.features.map((f, i) => (
          <span key={i} className="text-[10px] font-black px-3 py-1.5 bg-slate-50 border border-slate-100 text-slate-400 rounded-xl uppercase tracking-wider">
            {f}
          </span>
        ))}
      </div>

      <AnimatePresence>
        {isExpanded && service.details && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pt-4 mt-4 border-t border-slate-50">
              <p className="text-[12px] text-slate-600 leading-relaxed font-medium italic bg-slate-50 p-4 rounded-2xl border border-slate-100">
                {service.details}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button 
        onClick={() => setIsExpanded(!isExpanded)}
        className="mt-4 w-full py-3 text-[11px] font-black uppercase tracking-[0.15em] text-slate-900 hover:bg-slate-50 rounded-2xl transition-all flex items-center justify-center gap-2 border border-slate-100"
      >
        {isExpanded ? (
          <>
            Show Less <ChevronUp className="w-3.5 h-3.5" />
          </>
        ) : (
          <>
            Learn More <ChevronDown className="w-3.5 h-3.5" />
          </>
        )}
      </button>
    </motion.div>
  );
};

export default ServiceCard;
