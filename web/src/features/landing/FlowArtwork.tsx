import { Activity, Check, CircleCheck, Clock3 } from 'lucide-react'

function TreeNode({ x, y, size, symbol }: {
  x: number, y: number, size: number, symbol?: 'start' | 'branch' | 'end'
}) {
  return <g transform={`translate(${x} ${y}) scale(${size / 50})`}>
    <g className="os-tree-node">
      <ellipse cx="0" cy="16" rx="76" ry="66" fill="url(#os-shade)" />
      <circle r="51" cy="5" fill="url(#os-silver)" />
      <circle r="50" fill="url(#os-ceramic)" stroke="#fff" strokeWidth="2" />
      <circle r="39" fill={symbol ? 'url(#os-tangerine)' : 'url(#os-recess)'} />
      {symbol === 'start' && <Activity x="-24" y="-24" width="48" height="48" color="white" />}
      {symbol === 'end' && <Check x="-24" y="-24" width="48" height="48" color="white" strokeWidth="2.6" />}
      {symbol === 'branch' && <circle r="20" fill="url(#os-ceramic)" />}
      {!symbol && <circle r="35" cy="1" fill="url(#os-ceramic)" />}
      {!symbol && <circle r="8" fill="url(#os-graphite)" />}
    </g>
  </g>
}

export function DecisionTree() {
  const branches = [
    'M300 64 C300 154 132 120 132 218',
    'M300 64 C300 154 468 120 468 218',
    'M132 218 C132 312 48 286 48 382',
    'M132 218 C132 312 216 286 216 382',
    'M468 218 C468 312 384 286 384 382',
    'M468 218 C468 312 552 286 552 382',
  ]
  return <svg className="os-tree" viewBox="0 0 600 460">
    <defs>
      <radialGradient id="os-shade"><stop stopColor="#1e140b" stopOpacity=".38" /><stop offset="1" stopColor="#1e140b" stopOpacity="0" /></radialGradient>
      <radialGradient id="os-ceramic" cx=".33" cy=".17" r=".88">
        <stop stopColor="#fff" /><stop offset=".63" stopColor="#f6f6f4" /><stop offset="1" stopColor="#dcdcd9" />
      </radialGradient>
      <linearGradient id="os-recess" x2="0" y2="1"><stop stopColor="#a5a5a3" /><stop offset="1" stopColor="#fff" /></linearGradient>
      <linearGradient id="os-silver"><stop stopColor="#cacac8" /><stop offset=".4" stopColor="#fafaf8" /><stop offset=".9" stopColor="#b4b4b2" /><stop offset="1" stopColor="#dededb" /></linearGradient>
      <radialGradient id="os-tangerine" cx=".35" cy=".24" r=".76">
        <stop stopColor="#ff9243" /><stop offset=".64" stopColor="#ff5900" /><stop offset="1" stopColor="#e34300" />
      </radialGradient>
      <linearGradient id="os-graphite" x2=".6" y2="1"><stop stopColor="#626260" /><stop offset="1" stopColor="#101010" /></linearGradient>
    </defs>
    {branches.map((d, index) => (
      <g key={d} fill="none" className={index < 2 ? 'os-trunk' : 'os-twig'}>
        <path d={d} stroke="#dddcd8" strokeWidth="7" pathLength="1" />
        <path d={d} stroke={index === 1 || index === 4 ? 'var(--orange)' : '#b3b2ae'} strokeWidth="2.5" pathLength="1" />
      </g>
    ))}
    <TreeNode x={300} y={64} size={60} symbol="start" />
    <g className="os-tree-middle">
      <TreeNode x={132} y={218} size={48} />
      <TreeNode x={468} y={218} size={48} symbol="branch" />
    </g>
    <g className="os-tree-leaves">
      {[48, 216, 384, 552].map(x => <TreeNode key={x} x={x} y={382} size={x === 384 ? 51 : 38} symbol={x === 384 ? 'end' : undefined} />)}
    </g>
  </svg>
}

export function Assessment() {
  return <div className="os-sheets os-question-art">
    <div className="os-sheet">
      <img src="/landing/shoulder.webp" alt="" width="1024" height="1024" loading="lazy" />
      <strong>Where does<br />it hurt?</strong>
      {['Shoulder', 'Elbow', 'Wrist'].map(label => (
        <span className="os-choice" key={label}><i />{label}</span>
      ))}
    </div>
    <span className="os-stamp"><Check strokeWidth={2.6} /></span>
  </div>
}

function Plate({ x, radius, width, orange }: { x: number, radius: number, width: number, orange?: boolean }) {
  const face = x + width
  const rx = radius * .42
  return <g>
    <path d={`M${x} ${-radius} a${rx} ${radius} 0 0 0 0 ${radius * 2} h${width} v${-2 * radius} Z`}
      fill={orange ? 'url(#os-rubber)' : 'url(#os-steel)'} />
    <ellipse cx={face} rx={rx} ry={radius} fill={orange ? 'url(#os-tangerine)' : 'url(#os-ceramic)'} />
    <ellipse cx={face + 1} rx={rx - 2} ry={radius - 3} fill="none" stroke="white" strokeOpacity=".55" strokeWidth="2" />
    <ellipse cx={face + 1} rx={rx * .69} ry={radius * .69} fill="none" stroke={orange ? '#b63900' : '#999994'} strokeOpacity=".5" strokeWidth="2" />
    <ellipse cx={face + 2} rx={rx * .68} ry={radius * .68} fill="none" stroke="white" strokeOpacity=".5" strokeWidth="1.5" />
  </g>
}

export function Exercise() {
  return <svg className="os-weight" viewBox="0 0 600 460">
    <defs>
      <linearGradient id="os-steel" x2="0" y2="1">
        <stop stopColor="#d1d1cd" /><stop offset=".12" stopColor="white" /><stop offset=".35" stopColor="#efefed" />
        <stop offset=".73" stopColor="#a1a19e" /><stop offset=".93" stopColor="#d0d0cc" /><stop offset="1" stopColor="#969694" />
      </linearGradient>
      <linearGradient id="os-rubber" x2="0" y2="1">
        <stop stopColor="#ff6308" /><stop offset=".18" stopColor="#ff9140" /><stop offset=".52" stopColor="#ff5900" />
        <stop offset=".9" stopColor="#be3300" /><stop offset="1" stopColor="#f35100" />
      </linearGradient>
      <linearGradient id="os-grip" x2="0" y2="1">
        <stop /><stop offset=".23" stopColor="#525250" /><stop offset=".61" stopColor="#1a1a19" /><stop offset="1" />
      </linearGradient>
      <pattern id="os-knurl" width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M0 0L5 5M0 5L5 0" stroke="white" strokeOpacity=".25" strokeWidth=".7" />
      </pattern>
    </defs>
    <ellipse cx="300" cy="438" rx="195" ry="18" fill="url(#os-shade)" opacity=".46" />
    <g transform="translate(300 222)">
      <g className="os-barbell">
        <g className="os-plates-left">
          <Plate x={-220} radius={84} width={43} orange />
          <Plate x={-174} radius={116} width={51} />
          <Plate x={-122} radius={48} width={22} orange />
        </g>
        <rect x="-102" y="-26" width="210" height="52" fill="url(#os-steel)" />
        <rect x="-80" y="-29" width="160" height="58" rx="7" fill="url(#os-grip)" />
        <rect x="-76" y="-29" width="152" height="58" rx="7" fill="url(#os-knurl)" />
        <g className="os-plates-right">
          <Plate x={100} radius={48} width={22} orange />
          <Plate x={123} radius={116} width={51} />
          <Plate x={177} radius={84} width={43} orange />
          <ellipse cx="222" rx="16" ry="38" fill="url(#os-graphite)" />
          <ellipse cx="224" rx="12" ry="29" fill="none" stroke="white" strokeOpacity=".36" />
        </g>
      </g>
    </g>
  </svg>
}

export function Monitoring() {
  return <div className="os-monitor">
    <img loading="lazy" alt="" src="/landing/overview.webp" width="1024" height="1024" />
    <svg viewBox="0 0 600 460" fill="none">
      <path d="M100 60H60V100 M500 60H540V100 M100 402H60V362 M500 402H540V362" stroke="#777" strokeWidth="2.5" />
      <path className="os-arm-track" d="M176 195L350 201 456 176" stroke="white" strokeWidth="2" pathLength="1" />
      {[[176, 195], [350, 201], [456, 176]].map(([x, y]) => (
        <g key={x} className="os-landmark" transform={`translate(${x} ${y})`}>
          <circle r="22" stroke="white" strokeOpacity=".68" />
          <circle r="9" fill="var(--orange)" stroke="white" strokeWidth="3" />
        </g>
      ))}
    </svg>
    <div className="os-scan" />
  </div>
}

export function WorkoutReport() {
  return <div className="os-sheets os-report-art">
    <div className="os-sheet">
      <strong>Session complete</strong>
      <div className="os-hold-count">
        <svg viewBox="0 0 120 120" fill="none" strokeWidth="10">
          <circle cx="60" cy="60" r="54" stroke="#eee" />
          <circle cx="60" cy="60" r="54" stroke="var(--orange)" strokeLinecap="round" pathLength="1" />
        </svg>
        <b>03</b>Holds
      </div>
      <div className="os-report-list">
        {[1, 2, 3].map(n => <span key={n}><CircleCheck />Hold {n}</span>)}
      </div>
    </div>
    <span className="os-stamp"><Clock3 /></span>
  </div>
}
