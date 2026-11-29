import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { getForecast, getForecastByWellId, getWellHistory, getWellRainfallForecast, ForecastResponse, RainfallForecastResponse, getWells, WellSummary } from "../lib/api";
import ForecastChart from "../components/ForecastChart";
import RainfallChart from "../components/RainfallChart";
import RainfallForecastChart from "../components/RainfallForecastChart";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import LocationPredictor from "../components/LocationPredictor";
import ExportModal from "../components/ExportModal";
import DistrictList from "../components/DistrictList";
import SettingsMenu from "../components/SettingsMenu";
import AgreementModal from "../components/AgreementModal";
import MobileWellDrawer from "../components/MobileWellDrawer";

const GroundwaterMap = dynamic(() => import("../components/Map"), { ssr: false });
const StressMap = dynamic(() => import("../components/StressMap"), { ssr: false });

export default function Home() {
  const [pointForecast, setPointForecast] = useState<ForecastResponse | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [rainfall, setRainfall] = useState<any[]>([]);
  const [rainfallForecast, setRainfallForecast] = useState<RainfallForecastResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLocationPredictor, setShowLocationPredictor] = useState(false);
  const [selectedLat, setSelectedLat] = useState<number | undefined>();
  const [selectedLon, setSelectedLon] = useState<number | undefined>();
  const [showExportModal, setShowExportModal] = useState(false);
  const [currentWellId, setCurrentWellId] = useState<string | null>(null);
  const [currentDistrict, setCurrentDistrict] = useState<string | null>(null);
  const [mapView, setMapView] = useState<"wells" | "stress">("wells");
  const [locationPickerMode, setLocationPickerMode] = useState(false);
  const [zoomToDistrict, setZoomToDistrict] = useState<string | null>(null);
  const [districtWells, setDistrictWells] = useState<WellSummary[]>([]);
  const [loadingDistrict, setLoadingDistrict] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Check if user has accepted agreement
  useEffect(() => {
    const hasAccepted = localStorage.getItem('agreementAccepted');
    if (!hasAccepted) {
      setShowAgreement(true);
    }
  }, []);

  // Handle window resize - close mobile drawer if screen becomes desktop size
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1024 && mobileDrawerOpen) {
        setMobileDrawerOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [mobileDrawerOpen]);

  // Handle agreement acceptance
  const handleAcceptAgreement = () => {
    localStorage.setItem('agreementAccepted', 'true');
    setShowAgreement(false);
  };

  // Load dark mode preference from localStorage
  useEffect(() => {
    const savedMode = localStorage.getItem('darkMode');
    if (savedMode) {
      setDarkMode(savedMode === 'true');
    }
  }, []);

  // Save dark mode preference to localStorage
  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    localStorage.setItem('darkMode', newMode.toString());
  };

  async function handleWellSelect(wellId: string, districtName?: string) {
    // If empty wellId, clear selection
    if (!wellId) {
      setPointForecast(null);
      setHistory([]);
      setRainfall([]);
      setCurrentWellId(null);
      setMobileDrawerOpen(false);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    // Open drawer on mobile and tablet (≤1024px), use sidebar on desktop
    const isMobileOrTablet = typeof window !== 'undefined' && window.innerWidth <= 1024;
    if (isMobileOrTablet) {
      setMobileDrawerOpen(true);
    }
    
    try {
      const [h, fc] = await Promise.all([
        getWellHistory(wellId).catch(e => { console.warn(e); return { readings: [] }; }),
        getForecastByWellId(wellId)
      ]);
      setHistory(h.readings || []);
      setPointForecast(fc);
      setCurrentWellId(wellId);
      setCurrentDistrict(districtName || null);
      
      // Fetch rainfall data
      fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/v1/wells/${wellId}/rainfall`)
        .then(res => res.json())
        .then(data => {
          if (data.rainfall_data) {
            setRainfall(data.rainfall_data);
          }
        })
        .catch(e => console.warn("Could not load rainfall:", e.message));

      // Fetch CMIP6 predicted rainfall forecast
      getWellRainfallForecast(wellId)
        .then((rf) => setRainfallForecast(rf))
        .catch((e) => console.warn("Could not load rainfall forecast:", e.message));
    } catch (e: any) {
      setError(e.message);
      setPointForecast(null);
      setHistory([]);
      setRainfall([]);
      setRainfallForecast(null);
      setCurrentWellId(null);
      setCurrentDistrict(null);
    } finally {
      setLoading(false);
    }
  }

  function handleMapClick(lat: number, lon: number) {
    if (locationPickerMode) {
      setSelectedLat(lat);
      setSelectedLon(lon);
      setShowLocationPredictor(true);
    }
  }

  function handleDistrictClick(districtName: string) {
    setCurrentDistrict(districtName);
    setZoomToDistrict(districtName);
    setTimeout(() => setZoomToDistrict(null), 500);
    
    // Load wells for this district
    setLoadingDistrict(true);
    getWells()
      .then(wells => {
        const filtered = wells.filter(w => w.district?.toUpperCase() === districtName.toUpperCase());
        setDistrictWells(filtered);
      })
      .catch(e => console.error('Error loading district wells:', e))
      .finally(() => setLoadingDistrict(false));
  }

  const historyChartData = history.map((r: any) => ({
    date: r.date,
    head: r.head_msl_m,
    depth: r.depth_bgl_m,
  }));

  return (
    <div className="app-container" style={{ background: darkMode ? "#121b0e" : "#f7fbef" }}>
      {/* Sidebar Backdrop for Mobile */}
      {sidebarOpen && <div className="sidebar-backdrop visible" onClick={() => setSidebarOpen(false)} />}
      
      {/* Agreement Modal */}
      {showAgreement && <AgreementModal onAccept={handleAcceptAgreement} />}
      
      {/* Settings Menu */}
      <SettingsMenu 
        darkMode={darkMode} 
        onToggleDarkMode={toggleDarkMode}
        isOpen={settingsOpen}
        onToggle={setSettingsOpen}
      />
      
      {/* Map Section */}
      <div className="map-container">
        
        {/* Header Bar */}
        <div className="header-bar" style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1000,
          background: darkMode 
            ? "linear-gradient(to bottom, rgba(18,27,14,0.98), rgba(18,27,14,0.95))"
            : "rgba(247,251,239,0.92)",
          backdropFilter: "blur(10px)",
          borderBottom: darkMode ? "1px solid #2e3c25" : "1px solid #dde6cf",
          padding: "16px 24px",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {/* IIT Indore Logo */}
              <img 
                src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/iiti.png`}
                alt="IIT Indore" 
                style={{ 
                  height: "40px", 
                  width: "auto",
                  objectFit: "contain"
                }}
              />
              
              <div>
                <h1 className="header-title" style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em", color: darkMode ? "#f7fbef" : "#121b0e" }}>
                  <span className="title-full">MPGW Monitor</span>
                  <span className="title-short" style={{ display: 'none' }}>MPGW</span>
                </h1>
                <p className="header-subtitle" style={{ margin: "3px 0 0 0", fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase", color: darkMode ? "#93a285" : "#5f6f53", display: "flex", alignItems: "center", gap: 6 }}>
                  <span className="live-dot" aria-hidden="true" />Real-time forecasting & analysis
                </p>
              </div>
            </div>

            <div className="header-controls" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {/* Settings Button - Right corner on mobile */}
              <button
                onClick={() => {
                  setSettingsOpen(!settingsOpen);
                }}
                className="header-settings-btn"
                aria-label="Settings"
                style={{
                  display: 'none',
                  padding: '10px',
                  background: darkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.9)',
                  border: darkMode ? '1px solid rgba(255, 255, 255, 0.2)' : '1px solid rgba(0, 0, 0, 0.1)',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  color: darkMode ? '#dde6cf' : '#46563b',
                  minWidth: '44px',
                  minHeight: '44px',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = darkMode ? 'rgba(255, 255, 255, 0.15)' : 'rgba(255, 255, 255, 1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = darkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.9)';
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
              
              {/* Custom Location Toggle */}
              <div className="location-toggle" style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 14px",
                background: darkMode ? "#1b2715" : "#fff",
                borderRadius: "8px",
                border: darkMode ? "1px solid #2e3c25" : "1px solid #dde6cf",
              }}>
                <input
                  type="checkbox"
                  id="locationPicker"
                  checked={locationPickerMode}
                  onChange={(e) => setLocationPickerMode(e.target.checked)}
                  style={{
                    cursor: "pointer",
                    width: "18px",
                    height: "18px",
                    accentColor: "#3b7d10",
                  }}
                />
                <label
                  htmlFor="locationPicker"
                  style={{
                    fontSize: "13px",
                    fontWeight: 500,
                    color: darkMode ? "#c8d4b8" : "#46563b",
                    cursor: "pointer",
                    userSelect: "none",
                  }}
                >
                  📍 Custom Location
                </label>
              </div>

              {/* Map View Toggle */}
              <div className="view-toggle" style={{
                display: "flex",
                gap: "6px",
                background: darkMode ? "#1b2715" : "#eef4e2",
                borderRadius: "10px",
                padding: "4px",
              }}>
                <button
                  onClick={() => setMapView("wells")}
                  style={{
                    padding: "8px 20px",
                    background: mapView === "wells" 
                      ? (darkMode ? "#b6f24c" : "#121b0e")
                      : "transparent",
                    color: mapView === "wells" 
                      ? (darkMode ? "#121b0e" : "#b6f24c")
                      : (darkMode ? "#93a285" : "#5f6f53"),
                    border: "none",
                    borderRadius: "8px",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                    boxShadow: mapView === "wells" ? "0 2px 6px rgba(18,27,14,0.18)" : "none",
                    transition: "all 0.2s",
                  }}
                >
                  Wells
                </button>
                <button
                  onClick={() => setMapView("stress")}
                  style={{
                    padding: "8px 20px",
                    background: mapView === "stress" 
                      ? (darkMode ? "#b6f24c" : "#121b0e")
                      : "transparent",
                    color: mapView === "stress" 
                      ? (darkMode ? "#121b0e" : "#b6f24c")
                      : (darkMode ? "#93a285" : "#5f6f53"),
                    border: "none",
                    borderRadius: "8px",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                    boxShadow: mapView === "stress" ? "0 2px 6px rgba(18,27,14,0.18)" : "none",
                    transition: "all 0.2s",
                  }}
                >
                  Stress Map
                </button>
              </div>
            </div>
          </div>
        </div>
        
        {/* Map */}
        <div style={{ height: "100%", paddingTop: "80px" }}>
          {mapView === "wells" ? (
            <GroundwaterMap 
              onWellSelect={handleWellSelect} 
              onLocationSelect={handleMapClick}
              zoomToDistrict={zoomToDistrict}
              selectedWellId={currentWellId}
            />
          ) : (
            <StressMap 
              onDistrictSelect={(district) => setCurrentDistrict(district)} 
              zoomToDistrict={zoomToDistrict}
            />
          )}
        </div>
      </div>
      
      {showLocationPredictor && (
        <LocationPredictor 
          onClose={() => {
            setShowLocationPredictor(false);
            setSelectedLat(undefined);
            setSelectedLon(undefined);
            setLocationPickerMode(false);
          }}
          initialLat={selectedLat}
          initialLon={selectedLon}
        />
      )}
      
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} style={{ 
        width: "480px",
        padding: "32px 28px", 
        overflowY: "auto", 
        background: darkMode ? "#1b2715" : "#ffffff",
        borderLeft: darkMode ? "1px solid #2e3c25" : "1px solid #dde6cf",
        display: "flex",
        flexDirection: "column",
        gap: "24px",
      }}>
        
        {/* Close Button for Mobile */}
        <button
          className="sidebar-close-btn"
          onClick={() => setSidebarOpen(false)}
          style={{
            color: darkMode ? "#f7fbef" : "#121b0e",
          }}
          aria-label="Close sidebar"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
        
        {/* District Selector - Always visible */}
        {!pointForecast && (
          <div>
            <h3 style={{ 
              margin: "0 0 16px 0", 
              fontSize: 15, 
              fontWeight: 600, 
              color: darkMode ? "#f7fbef" : "#121b0e",
              letterSpacing: "-0.01em" 
            }}>
              Select District
            </h3>
            <DistrictList 
              onDistrictClick={handleDistrictClick}
              selectedDistrict={currentDistrict}
            />
          </div>
        )}

        {/* District Wells List */}
        {!pointForecast && currentDistrict && !loadingDistrict && districtWells.length > 0 && (
          <div style={{ 
            display: "flex", 
            flexDirection: "column",
            flex: 1,
            minHeight: 0,
          }}>
            <div style={{ 
              display: "flex", 
              justifyContent: "space-between", 
              alignItems: "center",
              marginBottom: 16,
              flexShrink: 0,
            }}>
              <h3 style={{ 
                margin: 0, 
                fontSize: 15, 
                fontWeight: 600, 
                color: darkMode ? "#f7fbef" : "#121b0e",
                letterSpacing: "-0.01em" 
              }}>
                Wells in {currentDistrict}
              </h3>
              <span style={{ 
                fontSize: 12, 
                color: darkMode ? "#93a285" : "#5f6f53", 
                fontWeight: 600,
                background: darkMode ? "#2e3c25" : "#eef4e2",
                padding: "4px 10px",
                borderRadius: "6px"
              }}>
                {districtWells.length} wells
              </span>
            </div>
            
            <div style={{ 
              display: "flex", 
              flexDirection: "column", 
              gap: "8px",
              flex: 1,
              overflowY: "auto",
              minHeight: 0,
            }}>
              {districtWells.map((well) => {
                const trendColor = 
                  well.trend_label === "Critical" ? "#dc2626" :
                  well.trend_label === "Watch" ? "#d97706" :
                  well.trend_label === "Stable" ? "#16a34a" : "#93a285";
                
                const geologyColor = 
                  well.geology_type === "Basalt" ? "#3b82f6" :
                  well.geology_type === "Granite" ? "#a855f7" :
                  well.geology_type === "Vindhyan" ? "#22c55e" : "#93a285";

                return (
                  <button
                    key={well.well_id}
                    onClick={() => handleWellSelect(well.well_id, well.district)}
                    style={{
                      background: darkMode ? "#2e3c25" : "#fff",
                      border: darkMode ? "1px solid #46563b" : "1px solid #dde6cf",
                      borderRadius: "10px",
                      padding: "12px 14px",
                      cursor: "pointer",
                      textAlign: "left",
                      transition: "all 0.2s",
                      flexShrink: 0,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = darkMode ? "#5f6f53" : "#c8d4b8";
                      e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.15)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = darkMode ? "#46563b" : "#dde6cf";
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  >
                    <div style={{ 
                      fontSize: 14, 
                      fontWeight: 600, 
                      color: darkMode ? "#f7fbef" : "#121b0e",
                      marginBottom: 8 
                    }}>
                      {well.well_id}
                    </div>
                    
                    <div style={{ 
                      display: "flex", 
                      gap: "10px", 
                      flexWrap: "wrap",
                      alignItems: "center" 
                    }}>
                      {/* Geology Type Badge */}
                      {well.geology_type && well.geology_type !== "Unknown" && (
                        <span style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: geologyColor,
                          background: `${geologyColor}15`,
                          padding: "3px 8px",
                          borderRadius: "5px",
                          border: `1px solid ${geologyColor}30`,
                        }}>
                          {well.geology_type}
                        </span>
                      )}
                      
                      {/* Trend Badge */}
                      {well.trend_label && well.trend_label !== "Unknown" && (
                        <span style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: trendColor,
                          background: `${trendColor}15`,
                          padding: "3px 8px",
                          borderRadius: "5px",
                          border: `1px solid ${trendColor}30`,
                        }}>
                          {well.trend_label}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {loadingDistrict && (
          <div style={{ 
            padding: "40px 20px", 
            textAlign: "center",
            color: darkMode ? "#93a285" : "#5f6f53",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "12px"
          }}>
            <div style={{
              width: "40px",
              height: "40px",
              border: `3px solid ${darkMode ? "#2e3c25" : "#dde6cf"}`,
              borderTopColor: "#3b7d10",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }} />
            <div style={{ fontSize: 14, fontWeight: 500 }}>Loading wells...</div>
          </div>
        )}
        
        {loading && (
          <div style={{ 
            padding: "60px 20px", 
            textAlign: "center",
            color: darkMode ? "#93a285" : "#5f6f53",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "12px"
          }}>
            <div style={{
              width: "40px",
              height: "40px",
              border: `3px solid ${darkMode ? "#2e3c25" : "#dde6cf"}`,
              borderTopColor: "#3b7d10",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }} />
            <div style={{ fontSize: 14, fontWeight: 500 }}>Loading well data...</div>
          </div>
        )}
        
        {error && (
          <div style={{ 
            padding: "16px 18px", 
            background: darkMode ? "#7f1d1d" : "#fef2f2", 
            color: darkMode ? "#fecaca" : "#991b1b", 
            borderRadius: "12px", 
            fontSize: 14,
            border: darkMode ? "1px solid #991b1b" : "1px solid #fecaca",
            lineHeight: "1.5"
          }}>
            {error}
          </div>
        )}
        
        {pointForecast && !loading && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Back Button */}
            <button
              onClick={() => {
                setPointForecast(null);
                setHistory([]);
                setCurrentWellId(null);
                setCurrentDistrict(null);
              }}
              style={{
                padding: "10px 16px",
                background: darkMode ? "#2e3c25" : "#eef4e2",
                color: darkMode ? "#c8d4b8" : "#46563b",
                border: "none",
                borderRadius: "8px",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                width: "fit-content",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = darkMode ? "#46563b" : "#dde6cf"}
              onMouseLeave={(e) => e.currentTarget.style.background = darkMode ? "#2e3c25" : "#eef4e2"}
            >
              ← Back to Districts
            </button>

            {/* Well Info Card */}
            <div style={{ 
              background: "linear-gradient(135deg, #1f4209 0%, #2d6110 55%, #3b7d10 100%)", 
              padding: "24px", 
              borderRadius: "16px",
              color: "white",
              boxShadow: "0 10px 25px rgba(59, 125, 16, 0.3)",
            }}>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.12em", color: "#b6f24c", marginBottom: 8 }}>
                Well ID
              </div>
              <h3 style={{ margin: 0, fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 600, lineHeight: "1.3", letterSpacing: "-0.01em" }}>
                {pointForecast.well_id.startsWith('POINT_') ? (
                  (() => {
                    const parts = pointForecast.well_id.replace('POINT_', '').split('_');
                    const lat = parseFloat(parts[0]);
                    const lon = parseFloat(parts[1]);
                    const latDir = lat >= 0 ? 'N' : 'S';
                    const lonDir = lon >= 0 ? 'E' : 'W';
                    return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
                  })()
                ) : (
                  pointForecast.well_id
                )}
              </h3>
              {pointForecast.geology_type && (
                <div style={{ 
                  marginTop: 12, 
                  display: "inline-block",
                  background: "rgba(255,255,255,0.2)",
                  padding: "6px 12px",
                  borderRadius: "6px",
                  fontSize: 12,
                  fontWeight: 600,
                }}>
                  {pointForecast.geology_type}
                </div>
              )}
              
              <button
                onClick={() => setShowExportModal(true)}
                style={{
                  marginTop: "16px",
                  padding: "10px 18px",
                  background: "#b6f24c",
                  color: "#121b0e",
                  border: "none",
                  borderRadius: "10px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  width: "100%",
                  justifyContent: "center",
                  transition: "all 0.2s",
                  boxShadow: "0 4px 10px rgba(0,0,0,0.15)",
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = "#c8f76f"}
                onMouseLeave={(e) => e.currentTarget.style.background = "#b6f24c"}
              >
                Export Report
              </button>
            </div>

            {/* Trend Status Card */}
            <div style={{ 
              background: pointForecast.trend_label === "Critical" ? "#fef2f2"
                : pointForecast.trend_label === "Watch" ? "#fffbeb"
                : pointForecast.trend_label === "Stable" ? "#f0fdf4" : "#f7fbef",
              padding: "24px", 
              borderRadius: "16px",
              border: `2px solid ${
                pointForecast.trend_label === "Critical" ? "#fecaca"
                : pointForecast.trend_label === "Watch" ? "#fde68a"
                : pointForecast.trend_label === "Stable" ? "#bbf7d0" : "#dde6cf"
              }`
            }}>
              <div style={{ 
                fontSize: 11, 
                fontWeight: 700, 
                textTransform: "uppercase", 
                letterSpacing: "0.08em", 
                color: "#5f6f53", 
                marginBottom: 8 
              }}>
                Status
              </div>
              <div style={{ 
                fontSize: 28, 
                fontWeight: 800,
                color: pointForecast.trend_label === "Critical" ? "#dc2626"
                  : pointForecast.trend_label === "Watch" ? "#d97706"
                  : pointForecast.trend_label === "Stable" ? "#16a34a" : "#5f6f53",
                marginBottom: 12,
                letterSpacing: "-0.02em"
              }}>
                {pointForecast.trend_label}
              </div>
              <p style={{ margin: 0, fontSize: 13, color: "#46563b", lineHeight: "1.6" }}>
                {pointForecast.recommendation}
              </p>
            </div>

            {/* Historical Chart - First */}
            {history.length > 0 && (
              <div style={{ 
                background: darkMode ? "#2e3c25" : "#fff", 
                padding: "24px", 
                borderRadius: "16px",
                border: darkMode ? "1px solid #46563b" : "1px solid #dde6cf",
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <h4 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: darkMode ? "#f7fbef" : "#121b0e" }}>
                    Historical Water Levels
                  </h4>
                  <span style={{ 
                    fontSize: 11, 
                    color: darkMode ? "#93a285" : "#5f6f53", 
                    fontWeight: 600,
                    background: darkMode ? "#1b2715" : "#eef4e2",
                    padding: "4px 10px",
                    borderRadius: "6px"
                  }}>
                    {(() => {
                      const dates = history.map((r: any) => new Date(r.date));
                      const oldestDate = new Date(Math.min(...dates.map(d => d.getTime())));
                      const newestDate = new Date(Math.max(...dates.map(d => d.getTime())));
                      const yearsDiff = (newestDate.getTime() - oldestDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
                      const years = Math.floor(yearsDiff);
                      
                      return years >= 1 
                        ? `${years} year${years > 1 ? 's' : ''}`
                        : `${history.length} readings`;
                    })()}
                  </span>
                </div>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={historyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#46563b" : "#dde6cf"} />
                    <XAxis 
                      dataKey="date" 
                      tick={{ fontSize: 11, fill: darkMode ? "#93a285" : "#5f6f53" }}
                      stroke={darkMode ? "#5f6f53" : "#c8d4b8"}
                      tickFormatter={(value) => {
                        const date = new Date(value);
                        return `${date.getMonth() + 1}/${date.getFullYear().toString().slice(2)}`;
                      }}
                      label={{ 
                        value: 'Date', 
                        position: 'insideBottom', 
                        offset: -5,
                        style: { fontSize: 12, fill: darkMode ? "#93a285" : "#5f6f53" }
                      }}
                    />
                    <YAxis 
                      tick={{ fontSize: 11, fill: darkMode ? "#93a285" : "#5f6f53" }}
                      stroke={darkMode ? "#5f6f53" : "#c8d4b8"}
                      domain={[(dataMin: number) => {
                        const values = historyChartData.map(d => d.head).filter(v => v != null);
                        const min = Math.min(...values);
                        const max = Math.max(...values);
                        const range = max - min;
                        const padding = Math.max(range * 0.2, 1);
                        return Math.floor((min - padding) * 10) / 10;
                      }, (dataMax: number) => {
                        const values = historyChartData.map(d => d.head).filter(v => v != null);
                        const min = Math.min(...values);
                        const max = Math.max(...values);
                        const range = max - min;
                        const padding = Math.max(range * 0.2, 1);
                        return Math.ceil((max + padding) * 10) / 10;
                      }]}
                      label={{ 
                        value: 'Head MSL (m)', 
                        angle: -90, 
                        position: 'insideLeft',
                        style: { fontSize: 12, fill: darkMode ? "#93a285" : "#5f6f53" }
                      }}
                    />
                    <Tooltip 
                      contentStyle={{
                        background: darkMode ? "#1b2715" : "#fff",
                        border: darkMode ? "1px solid #46563b" : "1px solid #dde6cf",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: darkMode ? "#f7fbef" : "#121b0e",
                      }}
                      labelFormatter={(value) => {
                        const date = new Date(value);
                        return date.toLocaleDateString();
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="head" 
                      stroke={darkMode ? "#b6f24c" : "#3b7d10"} 
                      strokeWidth={2.5}
                      dot={false}
                      name="Head (MSL)" 
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Forecast Chart - Second (moved up) */}
            <div style={{ 
              background: darkMode ? "#2e3c25" : "#fff", 
              padding: "24px", 
              borderRadius: "16px",
              border: darkMode ? "1px solid #46563b" : "1px solid #dde6cf",
            }}>
              <h4 style={{ margin: "0 0 16px 0", fontSize: 15, fontWeight: 600, color: darkMode ? "#f7fbef" : "#121b0e" }}>
                12-Month Forecast
              </h4>
              <ForecastChart data={pointForecast.forecast} />
            </div>

            {/* Rainfall Chart - Third (moved down) */}
            {rainfall.length > 0 && (
              <div style={{ 
                background: darkMode ? "#2e3c25" : "#fff", 
                padding: "24px", 
                borderRadius: "16px",
                border: darkMode ? "1px solid #46563b" : "1px solid #dde6cf",
              }}>
                <RainfallChart data={rainfall} darkMode={darkMode} />
              </div>
            )}

            {/* CMIP6 Predicted Rainfall Forecast */}
            {rainfallForecast && rainfallForecast.forecast.length > 0 && (
              <div style={{
                background: darkMode ? "#2e3c25" : "#fff",
                padding: "24px",
                borderRadius: "16px",
                border: darkMode ? "1px solid #46563b" : "1px solid #dde6cf",
              }}>
                <RainfallForecastChart
                  forecast={rainfallForecast.forecast}
                  scenario={rainfallForecast.scenario}
                  darkMode={darkMode}
                  note={rainfallForecast.note}
                />
              </div>
            )}
          </div>
        )}

        {!pointForecast && !loading && !currentDistrict && (
          <div style={{
            padding: "40px 20px",
            textAlign: "center",
            color: darkMode ? "#5f6f53" : "#93a285",
            fontSize: 14,
            lineHeight: "1.6"
          }}>
            <div style={{ fontWeight: 500, color: darkMode ? "#93a285" : "#5f6f53", marginBottom: 6 }}>
              Select a district or well
            </div>
            <div style={{ fontSize: 13 }}>
              Click on the map to view groundwater forecasts
            </div>
          </div>
        )}
      </aside>

      {showExportModal && currentWellId && (
        <ExportModal
          wellId={currentWellId}
          district={currentDistrict || undefined}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* Mobile Well Drawer */}
      <MobileWellDrawer
        isOpen={mobileDrawerOpen}
        onClose={() => {
          setMobileDrawerOpen(false);
          setPointForecast(null);
          setHistory([]);
          setRainfall([]);
          setRainfallForecast(null);
          setCurrentWellId(null);
        }}
        pointForecast={pointForecast}
        history={history}
        rainfall={rainfall}
        rainfallForecast={rainfallForecast}
        loading={loading}
        error={error}
        darkMode={darkMode}
        onExport={() => setShowExportModal(true)}
      />

      <style jsx global>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        
        ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        
        ::-webkit-scrollbar-track {
          background: #eef4e2;
        }
        
        ::-webkit-scrollbar-thumb {
          background: #c8d4b8;
          border-radius: 4px;
        }
        
        ::-webkit-scrollbar-thumb:hover {
          background: #93a285;
        }
      `}</style>
    </div>
  );
}
