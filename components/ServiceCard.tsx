
import React from 'react';
import { ServiceInfo } from '../types';

interface ServiceCardProps {
  service: ServiceInfo;
}

const ServiceCard: React.FC<ServiceCardProps> = ({ service }) => {
  return (
    <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-600">
          <i className={`fas ${service.icon}`}></i>
        </div>
        <h3 className="font-semibold text-slate-800 text-sm">{service.title}</h3>
      </div>
      <p className="text-xs text-slate-500 mb-3">{service.description}</p>
      <div className="flex flex-wrap gap-1">
        {service.features.map((f, i) => (
          <span key={i} className="text-[10px] px-2 py-1 bg-slate-100 text-slate-600 rounded-full">
            {f}
          </span>
        ))}
      </div>
    </div>
  );
};

export default ServiceCard;
