/** Places worth finding. Each is stamped in the Matador Passport when the player comes near. */
import { M_LAT, M_LON, ORIGIN } from './campus';

export interface Place { id: string; name: string; x: number; z: number; /** How near counts as a visit, in metres. */ r: number; note: string; /** Where the map puts the player down, if not at the spot itself. */ drop?: [number, number] }
const at = (lat: number, lon: number): { x: number; z: number } => ({ x: (lon - ORIGIN.lon) * M_LON, z: (ORIGIN.lat - lat) * M_LAT });

export const PLACES: Place[] = [
  { id: 'library', name: 'University Library', x: 0, z: -25, r: 30, drop: [0, 2], note: 'Known for decades as the Oviatt Library. Its columns stood in for Starfleet Academy in the 2009 Star Trek film.' },
  { id: 'soraya', name: 'The Soraya', x: 62, z: 375, r: 48, drop: [44, 372], note: 'The performing arts center opened in 2011 with about 1,700 seats behind a tall glass lobby.' },
  { id: 'statue', name: 'Matador Statue', ...at(34.23987, -118.52782), r: 13, note: 'The campus mascot, cape in hand. Go Matadors!' },
  { id: 'grove', name: 'Orange Grove', x: 235, z: 330, r: 45, drop: [222, 300], note: 'One of the last groves in a valley that was once covered with them. The survey counted 533 citrus trees here.' },
  { id: 'pond', name: 'Duck Pond', x: 305, z: 318, r: 24, drop: [300, 300], note: 'Turtles, ducks and shade at the edge of the orange grove.' },
  { id: 'sierra', name: 'Sierra Tower', x: -81, z: 84, r: 24, drop: [-62, 84], note: 'The slim tower over Sierra Hall is the easiest landmark to steer by. Try landing on it.' },
  { id: 'bayramian', name: 'Bayramian Hall', ...at(34.24031, -118.53079), r: 40, drop: [-128, -52], note: 'Admissions, financial aid and the longest lines of the first week.' },
  { id: 'fountain', name: 'Ralph Prator Fountain', ...at(34.23991, -118.53153), r: 19, drop: [-196, -34], note: 'Named for the first president of the college, back when it was San Fernando Valley State.' },
  { id: 'usu', name: 'University Student Union', ...at(34.24, -118.5263), r: 45, drop: [262, -30], note: 'Food, couches, games and events in the middle of the east side.' },
  { id: 'src', name: 'Student Recreation Center', ...at(34.23997, -118.52492), r: 52, drop: [398, -24], note: 'The Red Ring: gym, courts, a climbing wall and a pool next door.' },
  { id: 'garden', name: 'Botanic Garden', ...at(34.23884, -118.52656), r: 26, note: 'A living collection kept by the biology department, open to anyone who wanders in.' },
  { id: 'planetarium', name: 'Donald E. Bianchi Planetarium', ...at(34.23906, -118.52847), r: 20, note: 'A dome of stars tucked beside the science halls.' },
  { id: 'quake', name: 'Earthquake Garden', ...at(34.23691, -118.52801), r: 20, note: 'Made to remember 17 January 1994, when the Northridge earthquake damaged nearly every building on campus.' },
  { id: 'redwood', name: 'Redwood Hall', ...at(34.24195, -118.5262), r: 76, drop: [222, -262], note: 'Home of kinesiology and of the Matadors on the hardwood.' },
  { id: 'track', name: 'Matador Track & Field', ...at(34.24693, -118.52627), r: 80, note: 'Eight lanes of red. Hold Shift and try a lap.' },
  { id: 'housing', name: 'University Park', ...at(34.24811, -118.52533), r: 75, drop: [366, -932], note: 'Student housing on the north end, a long walk from an 8 a.m. in Sierra Hall.' },
  { id: 'chaparral', name: 'Chaparral Hall', ...at(34.23824, -118.52697), r: 40, drop: [182, 140], note: 'Biology labs behind an angled wall of glass.' },
  { id: 'epicenter', name: 'Epicenter (not)', ...at(34.23687, -118.52796), r: 14, note: 'The joke is in the title: the real epicenter of the 1994 quake was in Reseda.' },
];
