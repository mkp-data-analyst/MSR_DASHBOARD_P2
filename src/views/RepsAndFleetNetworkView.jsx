import React from 'react'
import {
  Users2,
  Phone,
  Mail,
  MapPin,
  Award,
  Truck,
  TrendingUp,
  Shield,
  Building,
} from 'lucide-react'
import { DEMO_PROFILES, ROLES, ROLE_LABELS, ROLE_COLORS } from '../constants/auth'

const FIELD_REPRESENTATIVES = [
  {
    id: 'rep-01',
    name: 'Amit Shinde',
    role: 'MSR Field Lead',
    division: 'SLCV (Commercial Fleet)',
    region: 'Mumbai & Konkan Hub',
    phone: '+91 98201 44321',
    email: 'amit.shinde@mkpgroup.com',
    target: 4500000,
    achievement: 108.6,
    dealers: 28,
    activeSchemes: 2,
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'rep-02',
    name: 'Ravi Ahuja',
    role: 'Distributor Sales Rep (DSR)',
    division: 'Genuine Spares & Guru Network',
    region: 'Pune & Western Highway',
    phone: '+91 98902 55190',
    email: 'ravi.ahuja@mkpgroup.com',
    target: 3200000,
    achievement: 107.8,
    dealers: 64,
    activeSchemes: 3,
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'rep-03',
    name: 'Vikram Joshi',
    role: 'Senior MSR Lead',
    division: 'MHCV Heavy Commercial',
    region: 'Nagpur & Central Depot',
    phone: '+91 97654 32110',
    email: 'vikram.joshi@mkpgroup.com',
    target: 8500000,
    achievement: 93.2,
    dealers: 19,
    activeSchemes: 1,
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'rep-04',
    name: 'Karthik Raman',
    role: 'MSR Executive',
    division: 'Fluids & Lubricants',
    region: 'Bengaluru & South Hub',
    phone: '+91 98450 11982',
    email: 'karthik.raman@mkpgroup.com',
    target: 2800000,
    achievement: 86.4,
    dealers: 42,
    activeSchemes: 1,
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
  },
]

export function RepsAndFleetNetworkView() {
  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1 rounded-md bg-amber-100 text-amber-900 border border-amber-200">
              <Users2 className="w-4 h-4 text-amber-700" />
            </span>
            <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
              Fleet Network Registry
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Field Representatives & Territory Coverage
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Active MSRs, DSR outreach executives, and dealer networks across all Indian commercial transit corridors
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200">
            {FIELD_REPRESENTATIVES.length} Active Leads
          </span>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {FIELD_REPRESENTATIVES.map((rep) => (
          <div
            key={rep.id}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start gap-4">
                <img
                  src={rep.avatar}
                  alt={rep.name}
                  className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shadow-2xs"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">{rep.name}</h3>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200">
                      {rep.role}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 mt-0.5">{rep.division}</p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {rep.region}
                  </p>
                </div>
              </div>

              {/* Performance Stats */}
              <div className="grid grid-cols-3 gap-2.5 mt-5 p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Monthly Target</span>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">
                    ₹{(rep.target / 100000).toFixed(1)}L
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Achievement</span>
                  <p className={`text-xs font-extrabold mt-0.5 ${rep.achievement >= 100 ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {rep.achievement}%
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Active Dealers</span>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">{rep.dealers} Outlets</p>
                </div>
              </div>
            </div>

            {/* Contact details */}
            <div className="pt-4 border-t border-slate-100 mt-5 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <span>{rep.phone}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{rep.email}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

    </div>
  )
}
