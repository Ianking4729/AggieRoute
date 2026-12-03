import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { buildings, type Lot } from './campus';

type Point = readonly [number, number];
const roads: Point[][] = [
  [[0, 77],[85, 85],[141, 86],[206, 91],[271, 89],[350, 83],[440, 78]],
  [[0, 150],[77, 151],[147, 147],[217, 155],[278, 160],[342, 162],[440, 149]],
  [[0, 213],[87, 213],[146, 216],[219, 213],[285, 221],[356, 225],[440, 222]],
  [[75, 0],[84, 53],[90, 105],[91, 149],[85, 229],[85, 260]],
  [[146, 0],[147, 64],[147, 118],[147, 147],[156, 186],[153, 260]],
  [[374, 0],[366, 61],[365, 113],[361, 156],[356, 227],[351, 260]],
  [[218, 0],[218, 52],[212, 92],[217, 155],[218, 213],[218, 260]],
  [[286, 0],[284, 53],[277, 89],[270, 118],[278, 160],[285, 221],[284, 260]],
];
const footprints: [number, number, number, number][] = [
  [17,12,24,18],[48,16,16,12],[20,52,43,15],[102,15,21,19],[103,47,26,20],[167,12,21,18],[189,22,16,19],
  [231,12,33,22],[236,51,38,18],[303,15,40,21],[302,49,52,21],[397,17,25,16],[389,51,30,12],[393,99,22,17],
  [13,99,24,14],[43,100,27,23],[108,105,21,22],[172,110,24,32],[231,109,24,20],[225,135,28,16],
  [266,98,29,18],[300,104,22,18],[305,136,32,17],[329,104,25,35],[391,124,35,12],[391,168,31,19],
  [22,171,29,17],[61,170,16,26],[105,177,27,23],[170,167,22,16],[175,192,21,13],[225,174,29,19],
  [267,181,32,22],[309,175,28,13],[315,193,31,16],[108,232,29,15],[174,230,21,18],[238,230,21,18],[304,238,30,14],
];
const greens = [[25,226,38,25],[174,47,31,29],[230,80,43,17],[293,93,31,26],[159,164,38,43],[384,191,46,21],[232,196,42,14],[295,230,40,26]];
const routeJoints: Record<string, Point[]> = {
  north: [[207,72],[212,90]],
  central: [[325,123],[305,124]],
  west: [[123,168],[147,148],[213,147]],
  south: [[310,201],[290,182]],
};

function paint(canvas: HTMLCanvasElement, lot: Lot, building: typeof buildings[number], zoom: number) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const dpi = window.devicePixelRatio || 1;
  canvas.width = width * dpi;
  canvas.height = height * dpi;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpi, dpi);
  ctx.fillStyle = '#ebefeb';
  ctx.fillRect(0, 0, width, height);
  const factor = Math.max(width / 440, height / 260) * zoom;
  ctx.translate(width / 2, height / 2);
  ctx.scale(factor, factor);
  ctx.translate(-220, -130);

  const line = (points: Point[], color: string, size: number, dash: number[] = []) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash(dash);
    ctx.beginPath();
    points.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    ctx.stroke();
    ctx.setLineDash([]);
  };
  greens.forEach(([x, y, w, h]) => {
    ctx.fillStyle = '#dce9dc';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
  });
  footprints.forEach(([x, y, w, h], index) => {
    ctx.fillStyle = index % 3 ? '#dae1dc' : '#d1dbd5';
    ctx.strokeStyle = '#cbd6cd';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 2);
    ctx.fill();
    ctx.stroke();
  });
  roads.forEach(road => line(road, '#dce3dc', 11));
  roads.forEach(road => line(road, '#fcfcf8', 8));
  ctx.fillStyle = '#738479';
  ctx.font = '600 9px system-ui';
  ctx.fillText('CAMPUS DRIVE', 14, 76);
  ctx.fillText('E MARKET ST', 11, 210);
  ctx.fillText('CAMPUS WALK', 157, 144);

  const route: Point[] = [lot.point, ...routeJoints[lot.id], [building.point[0], routeJoints[lot.id].at(-1)![1]], building.point];
  line(route, '#fffdf4', 8);
  line(route, '#8c6205', 3, [4, 5]);

  const marker = ([x, y]: Point, fill: string, symbol: string, color: string) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '800 12px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, x, y + 0.3);
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  };
  marker(lot.point, '#152744', 'P', '#fff');
  marker(building.point, '#efbe46', '★', '#152744');
}

export function CampusMap({ lot, buildingId }: { lot: Lot; buildingId: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const building = buildings.find(item => item.id === buildingId)!;
  useEffect(() => {
    const target = canvas.current!;
    const draw = () => paint(target, lot, building, zoom);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(target);
    return () => observer.disconnect();
  }, [building, lot, zoom]);

  return <div className="map-figure">
    <div className="map-window">
      <canvas ref={canvas} role="img" aria-label={`Schematic walking path from ${lot.name} to ${building.name}`} />
      <div className="map-controls">
        <button type="button" aria-label="Zoom in" disabled={zoom >= 1.5} onClick={() => setZoom(value => Math.min(1.5, value + .25))}><Plus size={16} /></button>
        <button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom(value => Math.max(1, value - .25))}><Minus size={16} /></button>
      </div>
    </div>
    <div className="map-legend"><span><b className="legend-lot">P</b> Parking</span><span><b className="legend-class">★</b> Class</span><span><b className="legend-path" /> Walk</span></div>
  </div>;
}
