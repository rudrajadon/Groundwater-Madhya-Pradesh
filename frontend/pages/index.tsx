import dynamic from "next/dynamic";
import Head from "next/head";
import { useState, useEffect } from "react";
import { getForecast, getForecastByWellId, getWellHistory, getWellRainfallForecast, ForecastResponse, RainfallForecastResponse, getWells, WellSummary } from "../lib/api";
import ForecastChart from "../components/ForecastChart";
import RainfallChart from "../components/RainfallChart";
import RainfallForecastChart from "../components/RainfallForecastChart";
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import LocationPredictor from "../components/LocationPredictor";
import ExportModal from "../components/ExportModal";
import DistrictList from "../components/DistrictList";
import AboutContent from "../components/AboutContent";
import { useRouter } from "next/router";
import AgreementModal from "../components/AgreementModal";
import MobileWellDrawer from "../components/MobileWellDrawer";

const GroundwaterMap = dynamic(() => import("../components/Map"), { ssr: false });
const StressMap = dynamic(() => import("../components/StressMap"), { ssr: false });

const SITE_URL = "https://rudrajadon.in/mpgroundwater/";
const SEO_TITLE = "MP Groundwater Monitor · Madhya Pradesh groundwater level forecasting";
const SEO_DESCRIPTION =
  "Madhya Pradesh groundwater levels on a live map: 1,082+ CGWB observation wells, district stress map and 12-month AI forecasts (PGNN + LSTM). Built at IIT Indore by Rudra Pratap Singh Jadon.";
const SEO_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "MP Groundwater Monitor",
  alternateName: ["MPGW Monitor", "Madhya Pradesh Groundwater Forecasting"],
  url: SITE_URL,
  description: SEO_DESCRIPTION,
  applicationCategory: "Science",
  operatingSystem: "Any (web browser)",
  isAccessibleForFree: true,
  inLanguage: "en",
  image: "https://rudrajadon.in/mpgroundwater/og-image.png",
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  keywords: "Madhya Pradesh groundwater, MP groundwater forecasting, groundwater level forecast, CGWB wells, groundwater stress map, PGNN, LSTM",
  spatialCoverage: { "@type": "Place", name: "Madhya Pradesh, India" },
  author: {
    "@type": "Person",
    name: "Rudra Pratap Singh Jadon",
    alternateName: "Rudra Jadon",
    url: "https://rudrajadon.in/",
    sameAs: ["https://github.com/rudrajadon", "https://www.linkedin.com/in/rudrajadon18/"],
  },
  sourceOrganization: {
    "@type": "Organization",
    name: "Water, Climate & Sustainability Lab, IIT Indore",
    parentOrganization: { "@type": "CollegeOrUniversity", name: "Indian Institute of Technology Indore" },
  },
};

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
  const [aboutOpen, setAboutOpen] = useState(false);
  const router = useRouter();

  // Open the About sheet when arriving from /about (or a ?about=1 link)
  useEffect(() => {
    if (router.isReady && router.query.about) {
      setAboutOpen(true);
      router.replace("/", undefined, { shallow: true });
    }
  }, [router.isReady]);

  // Close the About sheet with Escape
  useEffect(() => {
    if (!aboutOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setAboutOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aboutOpen]);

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
      <Head>
        <title>{SEO_TITLE}</title>
        <meta name="description" content={SEO_DESCRIPTION} />
        <link rel="canonical" href={SITE_URL} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="MP Groundwater Monitor" />
        <meta property="og:url" content={SITE_URL} />
        <meta property="og:title" content={SEO_TITLE} />
        <meta property="og:description" content={SEO_DESCRIPTION} />
        <meta property="og:image" content="https://rudrajadon.in/mpgroundwater/og-image.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="MP Groundwater Monitor map of observation wells across Madhya Pradesh" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={SEO_TITLE} />
        <meta name="twitter:description" content={SEO_DESCRIPTION} />
        <meta name="twitter:image" content="https://rudrajadon.in/mpgroundwater/og-image.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SEO_JSON_LD) }}
        />
      </Head>
      {/* Sidebar Backdrop for Mobile */}
      {sidebarOpen && <div className="sidebar-backdrop visible" onClick={() => setSidebarOpen(false)} />}
      
      {/* Agreement Modal */}
      {showAgreement && <AgreementModal onAccept={handleAcceptAgreement} />}
      
      {/* App bar: brand, primary tabs (Wells / Stress Map / About) and actions */}
      <header className={`app-bar ${darkMode ? "dark" : ""}`}>
        <div className="app-bar-brand">
          <img
            src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/iiti.png`}
            alt="IIT Indore"
            className="app-bar-logo"
          />
          <div className="app-bar-titles">
            <h1 className="app-bar-title">
              <span className="title-full">MP Groundwater Monitor</span>
              <span className="title-short" style={{ display: 'none' }}>MPGW</span>
            </h1>
            <p className="app-bar-subtitle">
              <span className="live-dot" aria-hidden="true" />Madhya Pradesh groundwater forecasts
            </p>
          </div>
        </div>

        <nav className="app-bar-tabs" aria-label="Views">
          <button
            type="button"
            className={`app-tab ${mapView === "wells" && !aboutOpen ? "active" : ""}`}
            onClick={() => { setMapView("wells"); setAboutOpen(false); }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="10" r="3" /><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /></svg>
            <span>Wells</span>
          </button>
          <button
            type="button"
            className={`app-tab ${mapView === "stress" && !aboutOpen ? "active" : ""}`}
            onClick={() => { setMapView("stress"); setAboutOpen(false); }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2 8l10 5 10-5-10-5z" /><path d="m2 16 10 5 10-5" /><path d="m2 12 10 5 10-5" /></svg>
            <span><span className="tab-label-long">Stress Map</span><span className="tab-label-short">Stress</span></span>
          </button>
          <button
            type="button"
            className={`app-tab ${aboutOpen ? "active" : ""}`}
            onClick={() => setAboutOpen(!aboutOpen)}
            aria-expanded={aboutOpen}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
            <span>About</span>
          </button>
        </nav>

        <div className="app-bar-actions">
          <button
            type="button"
            className={`app-chip location-toggle ${locationPickerMode ? "on" : ""}`}
            onClick={() => setLocationPickerMode(!locationPickerMode)}
            aria-pressed={locationPickerMode}
            title="Click anywhere on the map to forecast that spot"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="8" /></svg>
            {locationPickerMode ? "Click the map" : "Custom location"}
          </button>
          <button
            type="button"
            className="app-icon-btn"
            onClick={toggleDarkMode}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            title={darkMode ? "Light mode" : "Dark mode"}
          >
            {darkMode ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
            )}
          </button>
        </div>
      </header>

      {/* Map Section */}
      <div className="map-container">
        
        {/* Map */}
        <div className="map-area" style={{ height: "100%" }}>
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
      
      {/* About sheet: slides over the map so About never leaves the app */}
      <div
        className={`about-backdrop ${aboutOpen ? "open" : ""}`}
        onClick={() => setAboutOpen(false)}
        aria-hidden="true"
      />
      <section
        className={`about-sheet ${aboutOpen ? "open" : ""} ${darkMode ? "dark" : ""}`}
        aria-label="About this project"
        aria-hidden={!aboutOpen}
      >
        <div className="about-sheet-head">
          <div>
            <span className="eyebrow" style={{ color: darkMode ? "#b6f24c" : undefined }}>About</span>
            <div className="about-sheet-title">MP Groundwater Monitor</div>
          </div>
          <button type="button" className="app-icon-btn" onClick={() => setAboutOpen(false)} aria-label="Close About">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="about-sheet-body">
          <AboutContent darkMode={darkMode} />
        </div>
      </section>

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
            <span className="eyebrow" style={{ color: darkMode ? "#b6f24c" : undefined }}>Explore</span>
            <h3 style={{ 
              margin: "0 0 16px 0", 
              fontSize: 20, 
              fontWeight: 700, 
              color: darkMode ? "#f7fbef" : "#121b0e",
              letterSpacing: "-0.02em" 
            }}>
              Select a district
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
              background: darkMode
                ? (pointForecast.trend_label === "Critical" ? "rgba(220,38,38,0.12)"
                  : pointForecast.trend_label === "Watch" ? "rgba(217,119,6,0.12)"
                  : pointForecast.trend_label === "Stable" ? "rgba(22,163,74,0.12)" : "#1b2715")
                : (pointForecast.trend_label === "Critical" ? "#fef2f2"
                  : pointForecast.trend_label === "Watch" ? "#fffbeb"
                  : pointForecast.trend_label === "Stable" ? "#f0fdf4" : "#f7fbef"),
              padding: "24px", 
              borderRadius: "16px",
              border: `${darkMode ? 1 : 2}px solid ${
                darkMode
                  ? (pointForecast.trend_label === "Critical" ? "rgba(220,38,38,0.4)"
                    : pointForecast.trend_label === "Watch" ? "rgba(217,119,6,0.4)"
                    : pointForecast.trend_label === "Stable" ? "rgba(22,163,74,0.4)" : "#2e3c25")
                  : (pointForecast.trend_label === "Critical" ? "#fecaca"
                    : pointForecast.trend_label === "Watch" ? "#fde68a"
                    : pointForecast.trend_label === "Stable" ? "#bbf7d0" : "#dde6cf")
              }`
            }}>
              <div style={{ 
                fontSize: 11, 
                fontWeight: 700, 
                textTransform: "uppercase", 
                letterSpacing: "0.12em", 
                fontFamily: "var(--font-mono)",
                color: darkMode ? "#93a285" : "#5f6f53", 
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
              <p style={{ margin: 0, fontSize: 13, color: darkMode ? "#c8d4b8" : "#46563b", lineHeight: "1.6" }}>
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
          <div className={`empty-guide ${darkMode ? "dark" : ""}`}>
            <div className="empty-guide-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2.7S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.7 12 2.7z" />
              </svg>
            </div>
            <div className="empty-guide-title">Start exploring</div>
            <ol className="empty-guide-steps">
              <li><span>01</span>Pick a district above, or click one on the map</li>
              <li><span>02</span>Choose a well to see its history and 12-month forecast</li>
              <li><span>03</span>Switch to Stress Map to compare district risk</li>
            </ol>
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
