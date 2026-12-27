/** Places worth finding. Each is stamped in the Matador Passport when the player comes near. */
import { M_LAT, M_LON, ORIGIN } from './campus';

export interface Place { id: string; name: string; x: number; z: number; /** How near counts as a visit, in metres. */ r: number; note: string; /** Where the map puts the player down, if not at the spot itself. */ drop?: [number, number] }
const at = (lat: number, lon: number): { x: number; z: number } => ({ x: (lon - ORIGIN.lon) * M_LON, z: (ORIGIN.lat - lat) * M_LAT });

export const PLACES: Place[] = [
  { id: 'library', name: 'University Library', x: 0, z: -25, r: 30, drop: [0, 2], note: 'Known for decades as the Oviatt Library. Its columns stood in for Starfleet Academy in the 2009 Star Trek film.' },
  { id: 'soraya', name: 'The Soraya', x: 62, z: 375, r: 48, drop: [44, 372], note: 'The performing arts center opened in 2011 with about 1,700 seats behind a tall glass lobby. George Rickey’s steel blades, “Two Up, Two Down”, sway over the pool.' },
  { id: 'statue', name: 'Matador Statue', x: 139.8, z: -41.2, r: 13, drop: [140.5, -31.5], note: 'Jon Hair’s bronze matador has stood on its black plinth since 2011, cape trailing behind. Students leave red roses here for luck.' },
  { id: 'grove', name: 'Orange Grove', x: 256, z: 315, r: 45, drop: [232, 297.2], note: 'One of the last groves in a valley that was once covered with them. The survey counted 533 citrus trees here.' },
  { id: 'pond', name: 'Duck Pond', x: 303, z: 318, r: 26, drop: [309, 297.2], note: 'Turtles, ducks and shade at the edge of the orange grove.' },
  { id: 'sierra', name: 'Sierra Tower', x: -81, z: 84, r: 44, drop: [-46, 68], note: 'The slim tower over Sierra Hall is the easiest landmark to steer by. Try landing on it.' },
  { id: 'bayramian', name: 'Bayramian Hall', ...at(34.24031, -118.53079), r: 56, drop: [-136, -42], note: 'Admissions, financial aid and the longest lines of the first week.' },
  { id: 'fountain', name: 'Ralph Prator Fountain', ...at(34.23991, -118.53153), r: 19, drop: [-208, -38.5], note: 'A brown stone drum and a pale curved crown with the name of the university. Ralph Prator was the first president of the college.' },
  { id: 'usu', name: 'University Student Union', ...at(34.24, -118.5263), r: 45, drop: [262, -30], note: 'Food, couches, games and events in the middle of the east side.' },
  { id: 'src', name: 'Student Recreation Center', ...at(34.23997, -118.52492), r: 88, drop: [376, -130], note: 'The Red Ring: gym, courts, a climbing wall and a pool next door.' },
  { id: 'garden', name: 'Botanic Garden', x: 258, z: 85, r: 34, drop: [231.5, 89.2], note: 'A living collection kept by the biology department, open to anyone who wanders in.' },
  { id: 'planetarium', name: 'Donald E. Bianchi Planetarium', ...at(34.23906, -118.52847), r: 28, drop: [55, 52], note: 'A dome of stars tucked beside the science halls.' },
  { id: 'quake', name: 'Earthquake Garden', x: 122, z: 287, r: 20, drop: [132, 300], note: 'Marjorie Berkson Sievers made this garden from pieces of the parking structure that fell on 17 January 1994. The bent column is one of them.' },
  { id: 'redwood', name: 'Redwood Hall', ...at(34.24195, -118.5262), r: 96, drop: [262, -184], note: 'Home of kinesiology and of the Matadors on the hardwood.' },
  { id: 'track', name: 'Matador Track & Field', ...at(34.24693, -118.52627), r: 80, drop: [252, -756], note: 'Eight lanes of red. Hold Shift and try a lap.' },
  { id: 'housing', name: 'University Park', x: 369, z: -941, r: 75, drop: [385, -954], note: 'Student housing on the north end, a long walk from an 8 a.m. in Sierra Hall.' },
  { id: 'chaparral', name: 'Chaparral Hall', ...at(34.23824, -118.52697), r: 54, drop: [176, 160], note: 'Biology labs behind an angled wall of glass.' },
  { id: 'atec', name: 'Autodesk Technology Engagement Center', x: 157, z: -190, r: 30, drop: [161, -163.5], note: 'ATEC opened in August 2025 for engineering and computer science, with a makerspace, labs and the Global HSI Equity Innovation Hub.' },
  { id: 'letters', name: 'The “csun” Noodles', x: 522, z: 405, r: 15, drop: [529, 397], note: 'John Banks won a 1973 contest with these bent white pipes. Look twice: they spell the name of the university.' },
  { id: 'epicenter', name: 'Epicenter (not)', x: 127.7, z: 292.4, r: 14, drop: [127.7, 299.5], note: 'The joke is in the title: the real epicenter of the 1994 quake was in Reseda.' },
];
