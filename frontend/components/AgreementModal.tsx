import { useEffect, useState } from 'react';

interface AgreementModalProps {
  onAccept: () => void;
}

const INPUTS = [
  'Historical water levels (monthly)',
  'Geographic coordinates',
  'Geology type (Basalt, Granite, Vindhyan)',
  'Aquifer characteristics',
  'Depth below ground level',
  'Spatial relationships between wells',
];

const OUTPUTS = [
  '12-month groundwater level forecast',
  '95% confidence intervals',
  'Trend classification (Critical / Watch / Stable)',
  'District-level stress assessment',
  'Projected decline rates',
  'Seasonal variation patterns',
];

const LIMITATIONS = [
  'Forecasts follow historical patterns and may miss unprecedented events such as extreme droughts or unusual monsoons.',
  'Accuracy varies by region with data availability and geological complexity.',
  'Real-time factors like current rainfall, extraction rates or recharge activity are not included.',
  'Predictions assume historical water usage patterns continue.',
  'Custom locations are interpolated from nearby wells, so they are less accurate than monitored wells.',
  'Built for planning and research. Operational decisions need expert validation.',
];

function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export default function AgreementModal({ onAccept }: AgreementModalProps) {
  const [agreed, setAgreed] = useState(false);

  // Keep the page behind the dialog from scrolling
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  return (
    <div className="agree-overlay">
      <div className="agree-card" role="dialog" aria-modal="true" aria-labelledby="agree-title">
        <header className="agree-head">
          <div className="agree-logo-wrap">
            <img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/iiti.png`} alt="IIT Indore" className="agree-logo" />
          </div>
          <div className="agree-head-text">
            <span className="agree-eyebrow">MP Groundwater Monitor</span>
            <h2 id="agree-title" className="agree-title">Terms of use</h2>
            <p className="agree-sub">Please review how this system works and what it can and cannot tell you.</p>
          </div>
        </header>

        <div className="agree-body">
          <div className="agree-facts">
            <div><strong>1,000+</strong><span>CGWB wells</span></div>
            <div><strong>12 mo</strong><span>forecast horizon</span></div>
            <div><strong>PGNN + LSTM</strong><span>hybrid model</span></div>
          </div>

          <section className="agree-sec">
            <h3><span>01</span>Acknowledgement</h3>
            <p>
              Developed at the <strong>Indian Institute of Technology Indore</strong> under the guidance of{' '}
              <strong>Dr. Manish Kumar Goyal</strong> (Professor), with <strong>Deepak Mishra</strong> (PhD Scholar)
              and <strong>Rudra Pratap Singh Jadon</strong> (BTech Student).
            </p>
            <p>
              Groundwater monitoring data comes from the <strong>Central Ground Water Board (CGWB)</strong> and the
              State Ground Water Departments of Madhya Pradesh.
            </p>
          </section>

          <section className="agree-sec">
            <h3><span>02</span>Machine learning model</h3>
            <dl className="agree-spec">
              <div><dt>Architecture</dt><dd>Hybrid Position-aware Graph Neural Network (PGNN) + Long Short-Term Memory (LSTM)</dd></div>
              <div><dt>Framework</dt><dd>PyTorch with graph neural networks</dd></div>
              <div><dt>Training data</dt><dd>Multi-year groundwater level records from 1,000+ monitoring wells</dd></div>
            </dl>
          </section>

          <section className="agree-sec">
            <h3><span>03</span>Data inputs &amp; outputs</h3>
            <div className="agree-cols">
              <div>
                <h4>Inputs</h4>
                <ul className="agree-list">
                  {INPUTS.map((t) => <li key={t}><Check />{t}</li>)}
                </ul>
              </div>
              <div>
                <h4>Outputs</h4>
                <ul className="agree-list">
                  {OUTPUTS.map((t) => <li key={t}><Check />{t}</li>)}
                </ul>
              </div>
            </div>
          </section>

          <section className="agree-sec">
            <h3><span>04</span>Limitations</h3>
            <ul className="agree-notes">
              {LIMITATIONS.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </section>

          <section className="agree-sec">
            <h3><span>05</span>Disclaimer</h3>
            <div className="agree-disclaimer">
              Forecasts are for <strong>planning and research only</strong>. Actual groundwater conditions can differ
              because of precipitation, extraction, recharge, local geology and other factors. Do not use these
              predictions as the sole basis for water resource decisions; consult qualified hydrogeologists and local
              authorities first.
            </div>
          </section>
        </div>

        <footer className="agree-foot">
          <label className="agree-check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span className="agree-box" aria-hidden="true"><Check /></span>
            <span className="agree-check-text">I have read and understood the system information, limitations and disclaimer.</span>
          </label>
          <button type="button" className="agree-btn" onClick={onAccept} disabled={!agreed}>
            Accept &amp; continue
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </footer>
      </div>
    </div>
  );
}
