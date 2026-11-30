import { useEffect, useState } from "react";
import { ForecastResponse, RainfallForecastResponse } from "../lib/api";
import WellDetail from "./WellDetail";

interface MobileWellDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  pointForecast: ForecastResponse | null;
  history: any[];
  rainfall: any[];
  rainfallForecast: RainfallForecastResponse | null;
  loading: boolean;
  error: string | null;
  darkMode: boolean;
  onExport: () => void;
}

export default function MobileWellDrawer({
  isOpen,
  onClose,
  pointForecast,
  history,
  rainfall,
  rainfallForecast,
  loading,
  error,
  darkMode,
  onExport
}: MobileWellDrawerProps) {
  const [drawerHeight, setDrawerHeight] = useState<'partial' | 'full'>('partial');
  const [startY, setStartY] = useState<number | null>(null);
  const [currentY, setCurrentY] = useState<number | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  // Check if mobile or tablet screen
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 1024);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Reset to partial when opening
  useEffect(() => {
    if (isOpen) {
      setDrawerHeight('partial');
    }
  }, [isOpen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setStartY(e.touches[0].clientY);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startY === null) return;
    setCurrentY(e.touches[0].clientY);
  };

  const handleTouchEnd = () => {
    if (startY === null || currentY === null) return;

    const deltaY = currentY - startY;

    // Swipe down - close or go to partial
    if (deltaY > 50) {
      if (drawerHeight === 'full') {
        setDrawerHeight('partial');
      } else {
        onClose();
      }
    }
    // Swipe up - go to full
    else if (deltaY < -50) {
      setDrawerHeight('full');
    }

    setStartY(null);
    setCurrentY(null);
  };

  // Don't render on desktop (>768px)
  if (!isMobile || !isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="mobile-drawer-backdrop"
        onClick={onClose}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(18, 27, 14, 0.38)',
          backdropFilter: 'blur(2px)',
          zIndex: 1500, // Lower than export modal (2000)
          animation: 'fadeIn 0.3s ease-in-out',
        }}
      />

      {/* Drawer */}
      <div
        className={`mobile-well-drawer ${drawerHeight}`}
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          height: drawerHeight === 'full' ? '90vh' : '60vh',
          background: darkMode ? '#1b2715' : '#ffffff',
          borderTopLeftRadius: '24px',
          borderTopRightRadius: '24px',
          zIndex: 1501, // Lower than export modal (2000)
          boxShadow: '0 -12px 40px rgba(18, 27, 14, 0.22)',
          borderTop: darkMode ? '1px solid #2e3c25' : '1px solid #dde6cf',
          animation: 'slideUpDrawer 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
          transition: 'height 0.3s ease-in-out',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Drag Handle */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={{
            width: '100%',
            height: '40px',
            padding: '10px 0 0',
            boxSizing: 'border-box',
            display: 'flex',
            justifyContent: 'center',
            cursor: 'grab',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: '40px',
              height: '5px',
              background: darkMode ? '#46563b' : '#c8d4b8',
              borderRadius: '2px',
            }}
          />
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className={`drawer-close ${darkMode ? "dark" : ""}`}
          aria-label="Close"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        {/* Content */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '0 16px calc(24px + env(safe-area-inset-bottom)) 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          {loading && (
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
            <WellDetail
              pointForecast={pointForecast}
              history={history}
              rainfall={rainfall}
              rainfallForecast={rainfallForecast}
              darkMode={darkMode}
              compact
              onExport={onExport}
            />
          )}
        </div>
      </div>
    </>
  );
}
