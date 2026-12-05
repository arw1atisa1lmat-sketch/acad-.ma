import React, { useMemo, useState } from 'react';
import { Bus, MapPin, Navigation, Phone, Mail, Search, Info } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { haversineDistanceKm, MOROCCO_REGIONS, MOROCCO_SCHOOLS, MoroccoSchool } from '../data/moroccoSchools';

// Project Morocco coordinates (lat 21..36, lon -17..-1) onto a 600x480 SVG viewBox
function projectCoords(lat: number, lon: number) {
  const minLon = -17.2;
  const maxLon = -0.8;
  const minLat = 21.0;
  const maxLat = 36.2;
  const x = ((lon - minLon) / (maxLon - minLon)) * 540 + 30;
  const y = ((maxLat - lat) / (maxLat - minLat)) * 420 + 30;
  return { x, y };
}

export const DiscoveryAndTransport: React.FC = () => {
  const { student, t, accentColor } = useApp();
  const [activeTab, setActiveTab] = useState<'schools' | 'transport'>('schools');

  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSchool, setSelectedSchool] = useState<MoroccoSchool | null>(
    () => MOROCCO_SCHOOLS.find((s) => s.id === student?.schoolId) || MOROCCO_SCHOOLS[0]
  );

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported in this browser.');
      return;
    }
    setGeoStatus('Requesting optional GPS permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoStatus('Nearby distances calculated. Your verified school assignment was not changed.');
      },
      () => {
        setGeoStatus('Location permission declined. Showing full Morocco school directory.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = MOROCCO_SCHOOLS.filter((sch) => {
      if (regionFilter !== 'ALL' && sch.region !== regionFilter) return false;
      if (typeFilter !== 'ALL' && sch.schoolType !== typeFilter) return false;
      if (q && !sch.name.toLowerCase().includes(q) && !sch.city.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (userCoords) {
      return [...list].sort(
        (a, b) =>
          haversineDistanceKm(userCoords.lat, userCoords.lng, a.latitude, a.longitude) -
          haversineDistanceKm(userCoords.lat, userCoords.lng, b.latitude, b.longitude)
      );
    }
    return list;
  }, [regionFilter, typeFilter, searchQuery, userCoords]);

  const studentSchool = useMemo(
    () => MOROCCO_SCHOOLS.find((s) => s.id === student?.schoolId) || null,
    [student?.schoolId]
  );

  return (
    <div className="space-y-8">
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <MapPin className="w-7 h-7 text-[#D4AF37]" />
            <span>{activeTab === 'schools' ? t('schoolsDirectoryTitle') : t('transportTitle')}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            All 12 Moroccan regions · Optional proximity discovery without altering your verified school.
          </p>
        </div>

        <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#071224]">
          <button
            type="button"
            onClick={() => setActiveTab('schools')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              activeTab === 'schools'
                ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                : 'text-slate-500'
            }`}
          >
            <MapPin className="w-4 h-4" />
            <span>Schools Map</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('transport')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              activeTab === 'transport'
                ? 'bg-[#0B192E] text-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#071224]'
                : 'text-slate-500'
            }`}
          >
            <Bus className="w-4 h-4" />
            <span>{t('transportTitle')}</span>
          </button>
        </div>
      </div>

      {activeTab === 'schools' ? (
        <div className="space-y-6">
          {/* Filters */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchSchoolPlaceholder')}
                className="w-full ps-9 pe-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-transparent text-xs"
              />
            </div>

            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs"
            >
              <option value="ALL">All 12 Moroccan Regions</option>
              {MOROCCO_REGIONS.map((r) => (
                <option key={r.region} value={r.region}>
                  {r.region}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E3354] bg-white dark:bg-[#071224] text-xs"
            >
              <option value="ALL">All School Types</option>
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE">Private</option>
              <option value="MISSION">Mission</option>
            </select>

            <button
              type="button"
              onClick={requestLocation}
              style={{ backgroundColor: accentColor }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-[#071224] cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{t('useLocation')}</span>
            </button>
          </div>

          {geoStatus && (
            <div className="px-4 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/5 text-xs">
              {geoStatus}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Coordinate SVG Map of Morocco */}
            <div className="lg:col-span-6 p-5 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-[#071224] text-white space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#D4AF37]">Morocco Coordinate Map (12 Regions)</span>
                <span className="text-slate-400 font-mono-tabular">{filteredSchools.length} institutions plotted</span>
              </div>
              <svg viewBox="0 0 600 480" className="w-full h-80 rounded-xl bg-[#0B192E] border border-[#1E3354]">
                {/* Coordinate grid */}
                {[100, 200, 300, 400, 500].map((gx) => (
                  <line key={`x_${gx}`} x1={gx} y1={20} x2={gx} y2={460} stroke="#1E3354" strokeWidth="0.7" />
                ))}
                {[90, 180, 270, 360].map((gy) => (
                  <line key={`y_${gy}`} x1={20} y1={gy} x2={580} y2={gy} stroke="#1E3354" strokeWidth="0.7" />
                ))}

                {/* Stylized Morocco Coastline & Spine */}
                <path
                  d="M 415 38 L 455 58 L 520 75 L 510 140 L 455 215 L 365 280 L 250 325 L 145 385 L 65 440 L 110 345 L 220 265 L 300 185 L 345 120 L 385 65 Z"
                  fill="#122442"
                  stroke="#D4AF37"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                />

                {/* Optional User GPS Position */}
                {userCoords && (
                  <g>
                    {(() => {
                      const pt = projectCoords(userCoords.lat, userCoords.lng);
                      return (
                        <>
                          <circle cx={pt.x} cy={pt.y} r="7" fill="#38BDF8" fillOpacity="0.3" />
                          <circle cx={pt.x} cy={pt.y} r="3.5" fill="#38BDF8" />
                        </>
                      );
                    })()}
                  </g>
                )}

                {/* Plotted Moroccan Schools */}
                {filteredSchools.map((sch) => {
                  const { x, y } = projectCoords(sch.latitude, sch.longitude);
                  const isSelected = selectedSchool?.id === sch.id;
                  const isMySchool = student?.schoolId === sch.id;
                  return (
                    <g
                      key={sch.id}
                      onClick={() => setSelectedSchool(sch)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r={isSelected ? 8 : isMySchool ? 6.5 : 4.5}
                        fill={isMySchool ? '#10B981' : isSelected ? '#D4AF37' : '#F8FAFC'}
                        stroke="#071224"
                        strokeWidth="1.5"
                      />
                      {isSelected && (
                        <text
                          x={x + 10}
                          y={y + 4}
                          fill="#D4AF37"
                          fontSize="11"
                          fontWeight="600"
                        >
                          {sch.city}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {selectedSchool && (
                <div className="p-4 rounded-xl border border-[#1E3354] bg-[#0B192E] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[#D4AF37] font-semibold">
                        {selectedSchool.schoolType} · {selectedSchool.region}
                      </div>
                      <div className="text-sm font-bold">{selectedSchool.name}</div>
                      <div className="text-xs text-slate-300">{selectedSchool.address}</div>
                    </div>
                    {userCoords && (
                      <span className="text-xs font-mono-tabular text-[#D4AF37]">
                        {haversineDistanceKm(
                          userCoords.lat,
                          userCoords.lng,
                          selectedSchool.latitude,
                          selectedSchool.longitude
                        )}{' '}
                        km
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-4 text-[11px] text-slate-400 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {selectedSchool.contactPhone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {selectedSchool.contactEmail}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Directory List */}
            <div className="lg:col-span-6 space-y-3 max-h-[480px] overflow-y-auto">
              {filteredSchools.map((sch) => (
                <button
                  key={sch.id}
                  type="button"
                  onClick={() => setSelectedSchool(sch)}
                  className={`w-full p-4 rounded-xl border text-start cursor-pointer transition-colors ${
                    selectedSchool?.id === sch.id
                      ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                      : 'border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] hover:border-[#D4AF37]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-sm">{sch.name}</div>
                    <span className="text-[11px] font-semibold text-[#D4AF37]">{sch.schoolType}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {sch.city}, {sch.region} · {sch.levels.join(', ')}
                  </div>
                  {userCoords && (
                    <div className="text-[11px] font-mono-tabular text-emerald-500 mt-1">
                      {haversineDistanceKm(
                        userCoords.lat,
                        userCoords.lng,
                        sch.latitude,
                        sch.longitude
                      )}{' '}
                      km away
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl border border-[#D4AF37]/40 bg-[#D4AF37]/5 text-xs flex items-start gap-3">
            <Info className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold text-sm">Authorized School Transport Telemetry Policy</div>
              <p>{t('transportNoLiveGps')}</p>
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-slate-200 dark:border-[#1E3354] bg-white dark:bg-[#0B192E] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-[#D4AF37] font-semibold">Connected Institution</div>
                <h2 className="font-display text-2xl font-bold">
                  {studentSchool ? studentSchool.name : student?.schoolName || 'Verified School'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {studentSchool?.address || `${student?.city}, ${student?.region}`}
                </p>
              </div>
              <Bus className="w-8 h-8 text-[#D4AF37]" />
            </div>

            <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-[#1E3354] text-center space-y-2">
              <p className="text-sm font-medium">No Live Bus Provider Feed Connected</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                Once your school administrator connects an authorized transport provider feed for{' '}
                <strong>{student?.schoolName}</strong>, assigned bus routes, pickup windows, and real-time stop alerts appear here.
              </p>
              {studentSchool && (
                <div className="pt-2 text-xs text-slate-400">
                  Transport Desk Contact: {studentSchool.contactPhone} · {studentSchool.contactEmail}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
