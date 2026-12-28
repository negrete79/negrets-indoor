import { useEffect, useState } from 'react';
import { pad2, fmtDate } from '../../lib/utils';

export function ClockView({ size = 8 }: { size?: number }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(iv);
  }, []);
  return (
    <div style={{ textAlign: 'center', color: '#fff', fontFamily: 'Inter, sans-serif' }}>
      <div style={{ fontSize: `${size}vmin`, fontWeight: 800, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
        {pad2(now.getHours())}:{pad2(now.getMinutes())}<span style={{ opacity: .6, fontSize: `${size * 0.5}vmin` }}>:{pad2(now.getSeconds())}</span>
      </div>
      <div style={{ fontSize: `${size * 0.28}vmin`, color: '#9CA3AF', textTransform: 'capitalize', marginTop: 4 }}>{fmtDate(now)}</div>
    </div>
  );
}

export default ClockView;
