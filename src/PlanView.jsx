// Simple schematic of the GNPK plant and Iligan Bay shoreline (not to scale)
export default function PlanView() {
  return (
    <svg viewBox="0 0 300 120" className="db-map-svg" aria-hidden="true">
      <g fill="none" stroke="#2f6f63" strokeOpacity=".55" strokeWidth="1">
        <path d="M0 95 C40 80 70 100 110 85 S180 60 210 70 270 50 300 40" />
        <path d="M0 105 C40 92 75 110 115 96 S185 72 215 82 270 62 300 52" />
        <rect x="150" y="30" width="60" height="30" rx="2" />
        <rect x="160" y="38" width="18" height="14" />
        <rect x="184" y="38" width="18" height="14" />
        <path d="M120 70 L150 55 M210 45 L250 35 L270 45 L250 58" />
        <circle cx="228" cy="68" r="6" />
        <path d="M60 40 L90 30 L110 42 L84 54 Z" />
      </g>
    </svg>
  );
}
