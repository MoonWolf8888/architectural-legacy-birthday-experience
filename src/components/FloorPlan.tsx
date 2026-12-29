import { CANOPY_POSTS, COLUMNS, FURNITURE, GRID_X, GRID_Z, OUTLINE, ROOMS, TOUR, WALLS, roomArea, roomSize, wallPieces, type RoomId } from "../plan";

export interface Layers {
  furniture: boolean;
  structure: boolean;
  circulation: boolean;
  dimensions: boolean;
}

interface Props {
  mini?: boolean;
  layers?: Layers;
  pose?: { x: number; z: number; yaw: number } | null;
  active?: string | null;
  onRoom?: (id: RoomId) => void;
}

const ALL: Layers = { furniture: true, structure: true, circulation: true, dimensions: true };
const LABEL_Z: Record<string, number> = { living: 1.35, dining: 4.2, foyer: 7.5, study: 9.55, patio: 7.0 };

function Dim({ a, b, label }: { a: [number, number]; b: [number, number]; label: string }) {
  const vertical = a[0] === b[0];
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  return (
    <g stroke="#dff6ff" strokeWidth={0.025}>
      <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
      {[a, b].map(([x, y], i) => (
        <line key={i} x1={x - 0.14} y1={y + 0.14} x2={x + 0.14} y2={y - 0.14} />
      ))}
      <text x={mx} y={my - 0.14} fill="#dff6ff" stroke="none" fontSize={0.3} textAnchor="middle" fontFamily="var(--font-mono)" transform={vertical ? `rotate(-90 ${mx} ${my})` : undefined}>
        {label}
      </text>
    </g>
  );
}

/** Coordinated 2D drawing, generated from the same data as the 3D model. */
export default function FloorPlan({ mini, layers = ALL, pose, active, onRoom }: Props) {
  const viewBox = mini ? "-0.6 -0.6 14.2 13.3" : "-2.8 -3 18.2 18.2";
  return (
    <svg viewBox={viewBox} className="h-full w-full" role="img" aria-label="Ground floor plan of the L-shaped residence">
      {!mini && (
        <g stroke="#7fdcf5" strokeOpacity={0.09} strokeWidth={0.02}>
          {Array.from({ length: 19 }, (_, i) => (
            <line key={`x${i}`} x1={i - 3} y1={-3} x2={i - 3} y2={15.2} />
          ))}
          {Array.from({ length: 19 }, (_, i) => (
            <line key={`y${i}`} y1={i - 3} x1={-2.8} y2={i - 3} x2={15.4} />
          ))}
        </g>
      )}
      <polygon points={OUTLINE.map((p) => p.join(",")).join(" ")} fill="#10264a" />
      <rect x={6} y={5.2} width={7} height={5.4} fill="#2a2334" />
      {!mini && <rect x={6} y={5.2} width={7} height={2.6} fill="none" stroke="#e2be78" strokeWidth={0.02} strokeDasharray="0.16 0.12" />}

      {ROOMS.filter((r) => r.id !== "powder" && r.id !== "store").map((r) => (
        <rect
          key={r.id}
          x={r.x0}
          y={r.z0}
          width={r.x1 - r.x0}
          height={r.z1 - r.z0}
          fill={active === r.id ? "rgba(226,190,120,.22)" : "transparent"}
          className={onRoom ? "cursor-pointer outline-none hover:fill-[rgba(127,220,245,.14)] focus-visible:[stroke:#e2be78]" : ""}
          style={{ outline: "none" }}
          strokeWidth={0.1}
          onClick={onRoom ? () => onRoom(r.id as RoomId) : undefined}
          role={onRoom ? "button" : undefined}
          aria-label={onRoom ? `Go to ${r.name}` : undefined}
          tabIndex={onRoom ? 0 : undefined}
          onKeyDown={onRoom ? (e) => (e.key === "Enter" || e.key === " ") && onRoom(r.id as RoomId) : undefined}
        />
      ))}

      <g pointerEvents="none">
        {layers.furniture && (
          <g fill="none" stroke="#9fd9ee" strokeOpacity={0.55} strokeWidth={mini ? 0.05 : 0.025}>
            {FURNITURE.map((f, i) =>
              f.type === "plant" || f.type === "floorlamp" ? (
                <circle key={i} cx={(f.x0 + f.x1) / 2} cy={(f.z0 + f.z1) / 2} r={(f.x1 - f.x0) / 2} />
              ) : (
                <rect key={i} x={f.x0} y={f.z0} width={f.x1 - f.x0} height={f.z1 - f.z0} rx={0.06} />
              )
            )}
          </g>
        )}

        {WALLS.map((w) => (
          <g key={w.id}>
            {wallPieces(w)
              .filter((p) => p.y0 === 0 && !p.opening)
              .map((p, i) => (
                <rect
                  key={i}
                  x={w.axis === "h" ? p.from : w.at - w.t / 2}
                  y={w.axis === "h" ? w.at - w.t / 2 : p.from}
                  width={w.axis === "h" ? p.to - p.from : w.t}
                  height={w.axis === "h" ? w.t : p.to - p.from}
                  fill={w.id === "garden" ? "#8d7c62" : "#c9efff"}
                />
              ))}
            {w.openings.map((o, i) => {
              const h = w.axis === "h";
              const pt = (a: number, off: number) => (h ? [a, w.at + off] : [w.at + off, a]);
              const line = (a: number, b: number, off: number, key: string, color = "#7fdcf5", width = 0.03) => {
                const [x1, y1] = pt(a, off);
                const [x2, y2] = pt(b, off);
                return <line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} />;
              };
              if (o.kind === "window" || o.kind === "sidelight")
                return (
                  <g key={i}>
                    {line(o.from, o.to, -w.t / 2, "a")}
                    {line(o.from, o.to, 0, "b")}
                    {line(o.from, o.to, w.t / 2, "c")}
                  </g>
                );
              if (o.kind === "slider") {
                const q = (o.to - o.from) / 4;
                return (
                  <g key={i}>
                    {[0, 1, 2, 3].map((n) => line(o.from + q * n, o.from + q * (n + 1), n === 1 || n === 2 ? -0.07 : 0.07, `s${n}`, "#7fdcf5", 0.07))}
                  </g>
                );
              }
              if (o.kind === "open") return line(o.from, o.to, 0, `o${i}`, "rgba(127,220,245,.25)", 0.015);
              const len = o.to - o.from;
              const color = o.kind === "final" ? "#ffb45e" : "#e2be78";
              // hinge positions match the 3D door swings
              let d: string;
              if (h) d = `M ${o.from} ${w.at} L ${o.from} ${w.at - len} A ${len} ${len} 0 0 1 ${o.to} ${w.at}`;
              else d = `M ${w.at} ${o.to} L ${w.at - len} ${o.to} A ${len} ${len} 0 0 1 ${w.at} ${o.from}`;
              return <path key={i} d={d} fill="none" stroke={color} strokeWidth={o.kind === "final" ? 0.08 : 0.035} />;
            })}
          </g>
        ))}

        {layers.structure && (
          <g>
            {COLUMNS.map(([x, z], i) => (
              <rect key={i} x={x - 0.15} y={z - 0.15} width={0.3} height={0.3} fill="#e2be78" />
            ))}
            {CANOPY_POSTS.map(([x, z], i) => (
              <rect key={i} x={x - 0.08} y={z - 0.08} width={0.16} height={0.16} fill="#e2be78" />
            ))}
            {!mini && (
              <g stroke="#e2be78" strokeWidth={0.02} fill="none">
                {GRID_X.map((g) => (
                  <g key={g.label}>
                    <line x1={g.x} y1={-1.95} x2={g.x} y2={13.4} strokeDasharray="0.4 0.1 0.08 0.1" strokeOpacity={0.6} />
                    <circle cx={g.x} cy={-2.3} r={0.35} />
                    <text x={g.x} y={-2.18} fill="#e2be78" stroke="none" fontSize={0.34} textAnchor="middle">{g.label}</text>
                  </g>
                ))}
                {GRID_Z.map((g) => (
                  <g key={g.label}>
                    <line y1={g.z} x1={-1.75} y2={g.z} x2={13.6} strokeDasharray="0.4 0.1 0.08 0.1" strokeOpacity={0.6} />
                    <circle cy={g.z} cx={-2.1} r={0.35} />
                    <text y={g.z + 0.12} x={-2.1} fill="#e2be78" stroke="none" fontSize={0.34} textAnchor="middle">{g.label}</text>
                  </g>
                ))}
              </g>
            )}
          </g>
        )}

        {layers.circulation && !mini && (
          <polyline points={TOUR.map((p) => p.pos.join(",")).join(" ")} fill="none" stroke="#ffb45e" strokeWidth={0.05} strokeDasharray="0.18 0.14" />
        )}

        {ROOMS.map((r) => {
          const service = r.id === "powder" || r.id === "store";
          const cx = (r.x0 + r.x1) / 2;
          const cz = LABEL_Z[r.id] ?? (r.z0 + r.z1) / 2;
          if (mini)
            return service ? null : (
              <text key={r.id} x={cx} y={cz + 0.2} fill="#fff" fontSize={0.62} textAnchor="middle" fontFamily="var(--font-mono)">
                {r.code}
              </text>
            );
          const narrow = r.x1 - r.x0 < 3.2;
          return (
            <g key={r.id} textAnchor="middle" style={{ paintOrder: "stroke" }} stroke="#0d2040" strokeWidth={0.08}>
              <text x={cx} y={cz} fill="#fff" fontSize={service ? 0.22 : narrow ? 0.27 : 0.36} fontWeight={600}>
                {service ? r.name.toUpperCase() : `${r.code} ${r.name.replace("Entrance ", "").replace("Outdoor ", "").toUpperCase()}`}
              </text>
              {!service && (
                <>
                  <text x={cx} y={cz + 0.35} fill="#9fe4f8" fontSize={0.23} fontFamily="var(--font-mono)">
                    {roomSize(r)}
                  </text>
                  <text x={cx} y={cz + 0.65} fill="#e2be78" fontSize={0.23} fontFamily="var(--font-mono)">
                    {roomArea(r).toFixed(1)} m²
                  </text>
                </>
              )}
            </g>
          );
        })}

        {layers.dimensions && !mini && (
          <g>
            <Dim a={[0, -1.2]} b={[13, -1.2]} label="13 000" />
            <Dim a={[0, -0.55]} b={[6, -0.55]} label="6 000" />
            <Dim a={[6, -0.55]} b={[13, -0.55]} label="7 000" />
            <Dim a={[-1.15, 0]} b={[-1.15, 12]} label="12 000" />
            <Dim a={[14, 0]} b={[14, 5.2]} label="5 200" />
            <Dim a={[14, 5.2]} b={[14, 10.6]} label="5 400 patio" />
            <Dim a={[0, 13]} b={[3.3, 13]} label="3 300" />
            <Dim a={[3.3, 13]} b={[6, 13]} label="2 700" />
            <text x={6.5} y={14.3} fill="#9fe4f8" fontSize={0.28} fontFamily="var(--font-mono)" textAnchor="middle">
              EXT. WALLS 300 · PARTITIONS 150 · CLEAR HEIGHT 3 000
            </text>
            <text x={4.55} y={12.55} fill="#e2be78" fontSize={0.26} textAnchor="middle">▲ ENTRY</text>
            <text x={12.4} y={8.1} fill="#ffb45e" fontSize={0.24} textAnchor="end">LAST DOOR ▸</text>
          </g>
        )}

        {pose && (
          <g transform={`translate(${pose.x} ${pose.z}) rotate(${(-pose.yaw * 180) / Math.PI})`}>
            <path d="M0 0 L-0.9 -1.5 A1.75 1.75 0 0 1 0.9 -1.5 Z" fill="#ffb45e" opacity={0.25} />
            <circle r={mini ? 0.3 : 0.22} fill="#ffb45e" stroke="#fff" strokeWidth={0.07} />
          </g>
        )}
      </g>
    </svg>
  );
}
