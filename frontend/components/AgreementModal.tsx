import { useState } from 'react';

interface AgreementModalProps {
  onAccept: () => void;
}

export default function AgreementModal({ onAccept }: AgreementModalProps) {
  const [agreed, setAgreed] = useState(false);

  return (
    <div className="agree-overlay" style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: '20px',
      backdropFilter: 'blur(4px)',
    }}>
      <div className="agree-card" style={{
        background: 'white',
        borderRadius: '16px',
        maxWidth: '900px',
        width: '100%',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
      }}>
        {/* Header */}
        <div className="agree-head" style={{
          padding: '32px 40px',
          borderBottom: '1px solid #dde6cf',
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
        }}>
          <img 
            src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/iiti.png`}
            alt="IIT Indore" 
            className="agree-logo"
            style={{ 
              height: '64px',
              width: 'auto',
            }}
          />
          <div style={{ flex: 1 }}>
            <h2 className="agree-title" style={{
              fontSize: '28px',
              fontWeight: 800,
              color: '#121b0e',
              margin: '0 0 8px 0',
              letterSpacing: '-0.02em',
            }}>
              MP Groundwater Monitor
            </h2>
            <p style={{
              fontSize: '15px',
              color: '#5f6f53',
              margin: 0,
            }}>
              Terms of Use & System Information
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="agree-body" style={{
          padding: '32px 40px',
          overflowY: 'auto',
          flex: 1,
        }}>
          
          {/* Acknowledgement */}
          <section style={{ marginBottom: '32px' }}>
            <h3 style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#121b0e',
              marginBottom: '16px',
            }}>
              Acknowledgement
            </h3>
            <p style={{
              fontSize: '15px',
              color: '#46563b',
              lineHeight: '1.8',
              marginBottom: '12px',
            }}>
              This system has been developed at <strong>Indian Institute of Technology, Indore</strong> under the guidance of <strong>Dr. Manish Kumar Goyal</strong> (Professor, IIT Indore), <strong>Deepak Mishra</strong> (PhD Scholar, IIT Indore), and <strong>Rudra Pratap Singh Jadon</strong> (BTech Student, IIT Indore).
            </p>
            <p style={{
              fontSize: '15px',
              color: '#46563b',
              lineHeight: '1.8',
            }}>
              The groundwater monitoring data is sourced from the <strong>Central Ground Water Board (CGWB)</strong> and State Ground Water Departments of Madhya Pradesh.
            </p>
          </section>

          {/* Model Information */}
          <section style={{ marginBottom: '32px' }}>
            <h3 style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#121b0e',
              marginBottom: '16px',
            }}>
              Machine Learning Model
            </h3>
            <div style={{
              background: '#f7fbef',
              padding: '20px',
              borderRadius: '12px',
              marginBottom: '16px',
              border: '1px solid #dde6cf',
            }}>
              <div style={{ marginBottom: '12px' }}>
                <strong style={{ color: '#121b0e', fontSize: '15px' }}>Architecture:</strong>
                <span style={{ color: '#46563b', fontSize: '15px', marginLeft: '8px' }}>
                  Hybrid Position-aware Graph Neural Network (PGNN) + Long Short-Term Memory (LSTM)
                </span>
              </div>
              <div style={{ marginBottom: '12px' }}>
                <strong style={{ color: '#121b0e', fontSize: '15px' }}>Framework:</strong>
                <span style={{ color: '#46563b', fontSize: '15px', marginLeft: '8px' }}>
                  PyTorch with Graph Neural Networks
                </span>
              </div>
              <div>
                <strong style={{ color: '#121b0e', fontSize: '15px' }}>Training Data:</strong>
                <span style={{ color: '#46563b', fontSize: '15px', marginLeft: '8px' }}>
                  Multi-year historical groundwater level measurements from 1,000+ monitoring wells
                </span>
              </div>
            </div>
          </section>

          {/* Model Performance */}
          {/* Data Inputs & Outputs */}
          <section style={{ marginBottom: '32px' }}>
            <h3 style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#121b0e',
              marginBottom: '16px',
            }}>
              Data Inputs & Outputs
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <h4 style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  color: '#121b0e',
                  marginBottom: '12px',
                }}>
                  Input Features
                </h4>
                <ul style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  fontSize: '14px',
                  color: '#46563b',
                  lineHeight: '2',
                }}>
                  <li>• Historical water levels (monthly)</li>
                  <li>• Geographic coordinates</li>
                  <li>• Geology type (Basalt, Granite, Vindhyan)</li>
                  <li>• Aquifer characteristics</li>
                  <li>• Depth below ground level</li>
                  <li>• Spatial relationships between wells</li>
                </ul>
              </div>
              <div>
                <h4 style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  color: '#121b0e',
                  marginBottom: '12px',
                }}>
                  Output Predictions
                </h4>
                <ul style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  fontSize: '14px',
                  color: '#46563b',
                  lineHeight: '2',
                }}>
                  <li>• 12-month groundwater level forecast</li>
                  <li>• 95% confidence intervals</li>
                  <li>• Trend classification (Critical/Watch/Stable)</li>
                  <li>• District-level stress assessment</li>
                  <li>• Projected decline rates</li>
                  <li>• Seasonal variation patterns</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Limitations */}
          <section style={{ marginBottom: '32px' }}>
            <h3 style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#121b0e',
              marginBottom: '16px',
            }}>
              System Limitations
            </h3>
            <div style={{
              background: '#fffbeb',
              padding: '20px',
              borderRadius: '12px',
              border: '1px solid #fcd34d',
            }}>
              <ul style={{
                margin: 0,
                paddingLeft: '20px',
                fontSize: '14px',
                color: '#78350f',
                lineHeight: '1.9',
              }}>
                <li>Forecasts are based on historical patterns and may not account for unprecedented events such as extreme droughts or unusual monsoon patterns</li>
                <li>Model accuracy varies by region based on data availability and geological complexity</li>
                <li>Does not incorporate real-time factors like current rainfall, extraction rates, or recharge activities</li>
                <li>Predictions assume continuation of historical water usage patterns</li>
                <li>Spatial interpolation for custom locations has reduced accuracy compared to actual monitoring wells</li>
                <li>System is designed for planning and research purposes, not for operational decision-making without expert validation</li>
              </ul>
            </div>
          </section>

          {/* Disclaimer */}
          <section>
            <h3 style={{
              fontSize: '20px',
              fontWeight: 700,
              color: '#121b0e',
              marginBottom: '16px',
            }}>
              Important Disclaimer
            </h3>
            <div style={{
              background: '#fef2f2',
              padding: '20px',
              borderRadius: '12px',
              border: '1px solid #fecaca',
            }}>
              <p style={{
                fontSize: '14px',
                color: '#991b1b',
                lineHeight: '1.8',
                margin: 0,
              }}>
                This system provides forecasts for <strong>planning and research purposes only</strong>. Actual groundwater conditions may vary significantly due to precipitation, extraction rates, recharge patterns, geological variations, and other hydrogeological factors. The predictions should not be used as the sole basis for critical water resource management decisions. Always consult qualified hydrogeologists, water resource experts, and local authorities before implementing policies or actions based on these forecasts.
              </p>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="agree-foot" style={{
          padding: '24px 40px',
          borderTop: '1px solid #dde6cf',
          background: '#f7fbef',
          borderBottomLeftRadius: '16px',
          borderBottomRightRadius: '16px',
        }}>
          <label className="agree-check" style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '20px',
            cursor: 'pointer',
            userSelect: 'none',
          }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              style={{
                width: '20px',
                height: '20px',
                flexShrink: 0,
                margin: 0,
                cursor: 'pointer',
                accentColor: '#3b7d10',
              }}
            />
            <span style={{
              fontSize: '15px',
              color: '#121b0e',
              fontWeight: 500,
            }}>
              I have read and understood the system information, model limitations, and disclaimer
            </span>
          </label>
          <button
            onClick={onAccept}
            disabled={!agreed}
            style={{
              width: '100%',
              padding: '14px 24px',
              background: agreed ? '#121b0e' : '#c8d4b8',
              color: agreed ? '#b6f24c' : 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '16px',
              fontWeight: 700,
              cursor: agreed ? 'pointer' : 'not-allowed',
              transition: 'all 0.2s',
              boxShadow: agreed ? '0 4px 12px rgba(18, 27, 14, 0.25)' : 'none',
            }}
            onMouseEnter={(e) => {
              if (agreed) {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 6px 16px rgba(18, 27, 14, 0.3)';
              }
            }}
            onMouseLeave={(e) => {
              if (agreed) {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(18, 27, 14, 0.25)';
              }
            }}
          >
            Accept & Continue to Dashboard
          </button>
        </div>
      </div>

      <style jsx>{`
        @media (max-width: 768px) {
          .modal-content {
            padding: 20px;
          }
        }
        
        /* Scrollbar styling */
        div::-webkit-scrollbar {
          width: 10px;
        }
        
        div::-webkit-scrollbar-track {
          background: #dde6cf;
          border-radius: 10px;
        }
        
        div::-webkit-scrollbar-thumb {
          background: #93a285;
          border-radius: 10px;
        }
        
        div::-webkit-scrollbar-thumb:hover {
          background: #5f6f53;
        }
      `}</style>
    </div>
  );
}
