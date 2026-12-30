import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Phone,
  Mail,
  Clock,
  MapPin,
  Briefcase,
  ChevronRight,
  Edit2,
  Calendar,
  Sparkles,
  Stethoscope,
  HeartPulse,
  Award,
  Shield,
} from 'lucide-react';
import Badge from '../ui/badge/Badge';

export default function StaffCard({ employee, onEdit }) {
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);

  // Status badge color mapping
  const statusConfig = {
    Available: { bg: 'bg-ok-soft text-ok-ink border-ok/35', dot: 'bg-ok' },
    'On Duty': { bg: 'bg-well text-accent-ink border-line', dot: 'bg-accent' },
    'In Surgery': { bg: 'bg-crit-soft text-crit-ink border-crit/35', dot: 'bg-crit animate-pulse' },
    'On Leave': { bg: 'bg-warn-soft text-warn-ink border-warn/35', dot: 'bg-warn' },
    Active: { bg: 'bg-ok-soft text-ok-ink border-ok/35', dot: 'bg-ok' },
  };

  const currentStatus = employee.availabilityStatus || employee.status || 'Available';
  const statusStyle = statusConfig[currentStatus] || statusConfig.Available;

  // Fallback initials
  const initials = employee.name
    ? employee.name
        .replace('Dr. ', '')
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'KD';

  const isDoctor = employee.category === 'Doctors' || employee.name.startsWith('Dr.');

  return (
    <div
      onClick={() => navigate(`/employees/${employee.id}`)}
      className="group relative flex flex-col justify-between rounded-3xl border border-line bg-surface p-4 shadow-sm hover:border-accent hover:shadow-md transition-all duration-300 cursor-pointer overflow-hidden"
    >
      {/* Top Section: Portrait Photo Container */}
      <div className="relative w-full aspect-[4/4.5] sm:aspect-[4/4.8] overflow-hidden rounded-2xl bg-well border border-line">
        {!imgError && employee.photo ? (
          <img
            src={employee.photo}
            alt={employee.name}
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-4 bg-well text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-on-accent font-bold text-xl shadow-xs">
              {initials}
            </div>
            <span className="mt-2 text-xs font-semibold text-accent-ink">
              {employee.category || employee.department}
            </span>
            <span className="text-[10px] text-ink-2 font-mono">{employee.id}</span>
          </div>
        )}

        {/* Status Badge in Top-Right Corner */}
        <div className="absolute top-2.5 right-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border backdrop-blur-xs shadow-xs ${statusStyle.bg}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
            {currentStatus}
          </span>
        </div>

        {/* Category Pill in Top-Left Corner */}
        <div className="absolute top-2.5 left-2.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase tracking-wider bg-black/60 text-[#B7DAD7] backdrop-blur-xs shadow-xs">
            {employee.category || employee.department}
          </span>
        </div>

        {/* Hover Quick Action Buttons */}
        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/70 via-black/30 to-transparent flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="flex items-center gap-1.5">
            {employee.phone && (
              <a
                href={`tel:${employee.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="p-2 rounded-xl bg-white/90 hover:bg-surface text-accent-ink shadow-xs transition-transform hover:scale-110"
                title={`Call ${employee.name}`}
              >
                <Phone className="w-3.5 h-3.5" />
              </a>
            )}
            {employee.email && (
              <a
                href={`mailto:${employee.email}`}
                onClick={(e) => e.stopPropagation()}
                className="p-2 rounded-xl bg-white/90 hover:bg-surface text-accent-ink shadow-xs transition-transform hover:scale-110"
                title={`Email ${employee.name}`}
              >
                <Mail className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(employee);
              }}
              className="p-2 rounded-xl bg-white/90 hover:bg-surface text-accent-ink shadow-xs transition-transform hover:scale-110"
              title="Edit Staff Details"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Middle Section: Information Content */}
      <div className="pt-3.5 pb-2 space-y-2">
        {/* Name and ID */}
        <div>
          <div className="flex items-center justify-between gap-1">
            <h3 className="text-sm font-bold text-ink group-hover:text-accent-ink transition-colors truncate">
              {employee.name}
            </h3>
            <span className="font-mono text-[10px] font-semibold text-ink-2 shrink-0">
              {employee.id}
            </span>
          </div>

          <p className="text-xs font-semibold text-accent-ink truncate mt-0.5">
            {employee.designation}
          </p>
        </div>

        {/* Specialization / Department Pill */}
        <div className="flex items-center gap-1.5 text-[11px] text-ink-2 truncate">
          <span className="font-medium text-ink truncate">
            {employee.specialization || `${employee.department} Specialist`}
          </span>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line text-[11px]">
          <div className="flex items-center gap-1.5 text-ink-2">
            <Clock className="w-3.5 h-3.5 text-accent-ink shrink-0" />
            <span className="truncate">{employee.shift} Shift</span>
          </div>

          <div className="flex items-center gap-1.5 text-ink-2">
            <Award className="w-3.5 h-3.5 text-accent-ink shrink-0" />
            <span className="truncate">{employee.experience || '4 years'} exp</span>
          </div>
        </div>

        {/* Room / Ward Location Tag */}
        {employee.roomNumber && (
          <div className="flex items-center gap-1.5 py-1 px-2 rounded-lg bg-well border border-line text-[10px] text-accent-ink">
            <MapPin className="w-3 h-3 text-accent-ink shrink-0" />
            <span className="truncate font-medium">{employee.roomNumber}</span>
          </div>
        )}
      </div>

      {/* Bottom Section: Primary Action Button */}
      <div className="pt-2 border-t border-line flex items-center justify-between">
        <span className="text-[10px] text-ink-2 font-medium truncate">
          {employee.department}
        </span>

        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/employees/${employee.id}`);
          }}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-well hover:bg-accent text-accent-ink hover:text-on-accent text-xs font-bold transition-all shadow-2xs"
        >
          <span>View Profile</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
