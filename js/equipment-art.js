// Equipment icons and annotated diagrams share a 180 × 144 drawing area.
// Only static drawing data is interpolated into SVG markup.
const ink = '#473650', steel = '#b5b2d5', light = '#f3f1ff', dark = '#65567e';
const pad = '#a584df', pink = '#ff9ebd', mint = '#7bd6cb', gold = '#ffce72';

const path = (d, fill = 'none', width = 2.6, stroke = ink) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const box = (x,y,w,h,r,fill) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const oval = (x,y,rx,ry,fill) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const dot = (x,y,r,fill = gold) => oval(x,y,r,r,fill);
const move = (transform, art) => `<g transform="${transform}">${art}</g>`;
const rotate = (x,y,a,art) => move(`rotate(${a} ${x} ${y})`,art);
const pair = art => art + move('translate(180 0) scale(-1 1)',art);
const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
const shine = d => path(d,'none',2,'#fff9');
const tube = (d,w=6,color=steel) => path(d,'none',w+4.4) + path(d,'none',w,color);
const grip = d => tube(d,6,dark);
const cushion = (x,y,w,h,color=pad,angle=0) => rotate(x+w/2,y+h/2,angle,
  box(x,y,w,h,Math.min(6,h/2),color) + shine(`M${x+4} ${y+4}h${w-8}`));
const plate = (x,y,r,color=mint) => dot(x,y,r,color) + dot(x,y,r*.62,color) +
  dot(x,y,r*.25,light) + shine(`M${x-r*.75} ${y-r*.32}q${r*.1} ${-r*.31} ${r*.46} ${-r*.45}`);
const feet = (x=25,end=155,y=128) => tube(`M${x} ${y}H${end}`,7) +
  [x,end].map(a=>box(a-7,y-5,14,12,3,dark)).join('');
const stack = (x=23,y=16) => move(`translate(${x} ${y})`,
  box(0,0,32,125-y,8,steel) + box(5,6,22,111-y,4,light) +
  path(`M16 7V${80-y}`) + box(5,74-y,22,43,3,dark) +
  repeat(5,i=>path(`M6 ${81-y+i*7}h20`,'none',1.6)) + dot(12,92-y,3.5) + shine('M5 19V9q0-5 5-5h10'));
const seat = () => tube('M85 125V80L67 39') + cushion(66,35,17,51,pad,-11) +
  cushion(70,78,43,13,pink) + dot(85,101,4);
const roller = (x,y) => box(x-13,y-9,25,18,6,pink) + oval(x+8,y,7,9,pad) + dot(x+8,y,2.6,light);
const screen = (x,y,a=0) => rotate(x,y,a,box(x-17,y-11,34,22,4,dark) +
  box(x-12,y-7,24,10,2,mint) + path(`M${x-8} ${y-2}h4l3-3 3 5 3-3h4`,'none',1.5) +
  path(`M${x-4} ${y+7}h8`,'none',3,pink));
const pedal = (x,y) => tube(`M${x} ${y}l12 13`,4) + cushion(x+3,y+10,20,8,dark);

// Cardio
const bike = reclined => feet() + (reclined
  ? tube('M35 122L67 79 32 35M46 100H112') + cushion(36,33,18,51,pad,-23) +
    cushion(48,76,44,14,pink) + grip('M42 81h19') + dot(77,100,4) +
    tube('M127 89L145 38') + screen(144,35,14) + dot(124,100,23,mint) + plate(124,100,13,light) + pedal(124,100)
  : tube('M83 100L55 52M65 124L120 46V31M102 91L128 124') +
    dot(64,68,4) + cushion(34,43,42,13,pink,4) +
    grip('M100 36L107 45H132L141 33') + screen(120,23,10) +
    path('M57 119Q46 113 56 94L80 77Q110 66 128 91Q139 114 116 122Z',mint) +
    shine('M64 94L82 82Q100 75 113 84') + plate(83,101,16,light) + pedal(83,101));
const elliptical = feet(18,160) + tube('M126 124L109 41V28M126 93L57 111') + screen(108,21,10) +
  tube('M78 96L132 58 141 24M106 63L76 36',5) + grip('M138 39L143 17M77 37L71 15') +
  dot(110,58,5) + dot(44,96,28,mint) + plate(44,96,16,light) +
  tube('M46 85L124 72M37 107L132 103 92 61 78 36',4) +
  cushion(64,73,37,10,pink,-9) + cushion(74,96,37,10,pink,-3) + dot(92,61,4);
const treadmill = tube('M116 111L132 42') + tube('M73 53H145L134 111') +
  grip('M69 53H99') + screen(135,33,15) + dot(127,54,4,pink) +
  path('M9 112L32 92H139L166 112Z',dark) + path('M25 109L39 96H119L137 109Z',steel) +
  path('M119 93H145Q157 93 161 102L168 115H128Z',mint) +
  box(9,110,161,16,7,light) + box(17,124,20,8,3,dark) + box(142,124,20,8,3,dark) +
  dot(18,118,4,pad) + path('M29 118H110','none',3,pad) + path('M141 118h14');
const steps = feet(32,150) + tube('M137 119L126 32M42 100V67L88 39H129') +
  screen(123,20,10) + grip('M42 82V67L87 39H103') +
  path('M28 121V102H48V84H68V66H88V49H126L147 122Z',dark) +
  path('M60 122L116 50H132L152 122Z',mint) +
  repeat(4,i=>box(25+i*20,99-18*i,35,7,3,light)) + plate(123,101,12,pad) + shine('M132 66l5 19');

// Weight machines
const seated = () => feet() + stack() + seat();
const legs = curl => seated() + tube(curl?'M104 87L119 82 152 87':'M104 87L117 83 124 116') +
  dot(114,83,7) + (curl ? roller(151,87) + roller(101,70) : roller(124,116)) + grip('M65 89H77');
const press = overhead => seated() + (overhead
  ? tube('M40 60L69 19H118L130 38') + grip('M112 38H134') + dot(68,19,6)
  : tube('M40 20H98L131 61') + grip('M130 47V70') + dot(98,20,6));
const frontSeat = () => stack(74,14) + feet(43,137) + tube('M90 129V79') +
  cushion(73,38,34,52) + cushion(65,83,50,14,pink) + dot(90,107,4);
const butterfly = frontSeat() + pair(tube('M90 22H54L26 38V81L43 86') +
  dot(54,22,5) + cushion(20,46,14,30,pink) + grip('M43 53V86'));
const thigh = frontSeat() + pair(tube('M88 96L53 105 37 125') +
  cushion(45,73,16,32,mint,-19) + grip('M30 124h14') + dot(61,102,4));
const pulldown = feet(34,144) + stack(38,12) + tube('M53 18H112M94 127V95M117 125V83') +
  dot(112,18,6) + path('M112 24V36') + tube('M64 48L83 36H141L160 48',4) +
  grip('M60 50L81 37M143 37L163 50') + cushion(74,91,43,14) + roller(116,79);
const horizontalPress = feet(18,162) + stack(16,23) + tube('M44 107H152M140 126L151 66') +
  tube('M73 106V87L49 52') + cushion(49,43,18,51,pad,-26) + cushion(59,81,46,13,pink) +
  dot(73,106,4) + cushion(133,48,19,53,mint,12) + path('M139 61l8 2M137 71l8 2M135 81l8 2');
const armCurl = feet() + stack(129,21) + tube('M53 125V92M95 125V63L123 84 137 55') +
  cushion(30,84,42,14,pink) + cushion(68,54,53,17,pad,29) + dot(122,83,7) + grip('M128 52H144');
const abdominal = seated() + tube('M53 55L93 29 121 58M98 91L119 119') +
  dot(93,29,5) + grip('M102 39L119 56') + roller(121,60) + roller(119,118);
const row = feet() + stack(129,18) + tube('M55 125V87M96 125L92 55M108 124L126 87') +
  cushion(34,84,45,14,pink) + cushion(82,41,17,34) + cushion(112,88,11,32,dark,22) +
  tube('M145 29L115 58') + grip('M115 47V73') + dot(145,29,5);
const multiHip = feet(26,151) + stack(26,17) + tube('M69 123V37H144V123M73 60H106L134 94') +
  grip('M79 37h27M124 37h19') + dot(106,60,12,pad) + dot(106,60,4) + roller(135,95) +
  cushion(71,118,78,10,dark);

// Benches, plate-loaded equipment and racks
const bench = (slope=0) => tube('M47 129V100M124 129V100M29 130H61M110 130H140M47 105H124') +
  cushion(29,90,40,14,pink) + rotate(69,95,-slope,cushion(69,89,79,15));
const benchPress = feet() + tube('M39 126V44M137 126V44M36 53H46M131 53H140') +
  tube('M12 48H165',5,light) + pair(box(18,25,13,46,4,mint) + box(31,31,6,34,2,steel)) +
  path('M64 105L78 70H102L116 105Z',pad) + box(64,104,52,10,4,pink) + tube('M90 117V129');
function leverPress(angle, footRoll=false) {
  const pivot = 53 - angle;
  return feet(22,158) + tube(`M144 125V${pivot}H73L55 ${pivot+14}`) +
    grip(`M45 ${pivot+14}h20`) + bench(angle) + tube(`M123 126V${pivot+7}H83L74 ${pivot+19}`) +
    grip(`M66 ${pivot+19}h19`) + dot(124,pivot+7,6) +
    plate(145,pivot,22,mint) + dot(145,pivot,6,steel) + (footRoll ? roller(27,82) : '');
}
const romanChair = feet(25,155) + tube('M45 126L123 54M99 126L128 55M36 124L35 98') +
  cushion(22,83,14,44,dark,-32) + roller(54,88) + cushion(97,46,51,22,pad,-30) +
  tube('M127 60L145 73') + grip('M140 70l17 9') + dot(88,86,5);
const sissy = path('M16 120L52 83H154L130 120Z',steel) + box(16,120,114,10,4,dark) +
  tube('M134 100V49M54 119V92') + cushion(95,35,59,34) + dot(134,79,4) +
  cushion(33,84,65,21,pink) + oval(90,94,9,11,pad) + dot(90,94,3,light);
const bar = y => tube(`M8 ${y}H172`,5,light) + pair(box(14,y-19,10,38,3,mint));
const smith = angle => feet(27,153) + tube('M30 124V15H150V124',9,dark) +
  pair(tube('M44 19V124',4,light) + repeat(7,i=>dot(30,31+i*12,1.7,steel)) +
    box(38,45,12,24,3,pad)) + bar(55) + move('translate(21 18) scale(.76 .86)',bench(angle));
const rack = feet(34,146) + pair(tube('M28 128L43 23M43 23V121M43 77L23 99V131',7,dark) +
  tube('M16 132H43') + repeat(6,i=>dot(43,37+i*9,1.6,light)) + grip('M43 46h10')) + bar(38);
const sled = feet(17,162) + tube('M154 22V126M53 120L144 18M73 126L162 28') +
  tube('M61 119L24 76') + cushion(18,68,17,57,pad,-37) + cushion(47,107,39,14,pink,-17) +
  cushion(89,21,22,63,dark,-43) + path('M82 43l7-6M90 52l7-6M98 61l7-6M106 70l7-6','none',2,light) +
  tube('M106 58L139 64') + plate(138,66,22,mint) + dot(138,66,6,light) + grip('M60 101l14-9');
const hack = feet() + tube('M144 24V126M49 121L142 19M64 126L159 22') +
  cushion(86,32,20,69,pad,42) + cushion(81,29,40,16,pink,42) + plate(129,62,19) + cushion(23,84,19,47,dark,-44);
const station = feet(40,140) + pair(tube('M46 127L56 21H91M65 61H37V76H22M37 76V54') +
  grip('M56 19L19 29M37 63V50M20 76H32') + cushion(37,56,31,12,pink) + cushion(36,105,27,9,dark)) +
  tube('M55 62H125') + cushion(76,41,28,43);
const cables = tube('M22 17H158') + pair(stack(11,11) + tube('M16 126H48') + dot(44,25,6) +
  path('M44 31L59 60') + dot(59,60,3) + path('M59 63L52 77 74 70Z',light) + grip('M52 77L74 70'));

// Hand weights and accessories
const fixedBar = ez => rotate(90,72,-20,tube(ez?'M15 72H43L58 60 74 72H106L122 60 137 72H165':'M15 72H165',7,light) +
  pair(box(17,44,18,56,5,pad) + box(9,51,9,42,4,pink) + shine('M22 65V52M14 63V57')));
const dumbbell = (x,y,a) => move(`translate(${x} ${y}) rotate(${a})`,tube('M-24 0H24',9,light) +
  [-1,1].map(i=>move(`scale(${i} 1)`,box(15,-20,17,40,4,pad) + box(29,-14,9,28,3,pink) +
    shine('M20 -6v-8'))).join(''));
const weights = dumbbell(62,51,-26) + dumbbell(116,93,-26);
const ball = dot(90,78,55,pink) + repeat(4,i=>path(`M${39+Math.abs(1.5-i)*2} ${55+i*16}q48 13 ${102-Math.abs(1.5-i)*4} 0`,'none',1.7,'#bf5f95')) +
  shine('M51 55Q60 34 84 31') + oval(66,45,6,4,light);
const foam = rotate(90,78,-24,box(30,46,119,64,18,mint) +
  repeat(5,i=>path(`M44 ${52+i*13}h86`,'none',2,'#438d98')) + oval(141,78,19,32,mint) + oval(141,78,11,21,dark) + shine('M43 55h84'));
const belt = path('M20 119L46 94H157L136 119Z',steel) + box(20,118,116,10,4,dark) +
  tube('M125 113L139 51') + box(107,32,50,27,8,pad) + box(117,24,30,9,3,light) +
  dot(141,44,5,pink) + tube('M109 43Q33 16 24 58T109 55',8,dark) + dot(111,49,6);

// [part label, anchor x, anchor y, label y] for the left and right callouts.
const drawings = {
  'exercise-ball': [ball, ['둥근 공',52,54,31], ['표면 홈',125,90,108]],
  'foam-roller': [foam, ['원통',64,65,34], ['단면',137,59,90]],
  'elliptical-m770e': [elliptical, ['긴 손잡이',74,26,24], ['발판',100,100,113]],
  'upright-bike': [bike(false), ['안장',52,48,32], ['페달',97,115,104]],
  'recumbent-bike': [bike(true), ['등받이',43,54,35], ['앞 페달',136,114,97]],
  'lexco-stair-climber': [steps, ['계단',66,84,69], ['조작부',124,21,30]],
  'treadmill': [treadmill, ['벨트',59,102,81], ['손잡이',95,53,43]],
  'fixed-straight-barbell': [fixedBar(false), ['일자 봉',78,76,42], ['고정 추',152,50,82]],
  'fixed-ez-bar': [fixedBar(true), ['굽은 봉',56,72,42], ['고정 추',152,50,82]],
  dumbbells: [weights, ['손잡이',62,51,24], ['고정 추',142,82,62]],
  'arm-curl': [armCurl, ['팔 받침',92,62,37], ['손잡이',135,53,76]],
  'hip-adduction': [thigh, ['다리 패드',52,89,62], ['발 받침',143,124,105]],
  'leg-extension': [legs(false), ['등받이',72,53,35], ['앞 롤러',124,116,93]],
  'leg-curl': [legs(true), ['위 패드',101,70,48], ['뒤 롤러',151,87,105]],
  'lat-pulldown': [pulldown, ['긴 바',78,39,27], ['다리 패드',115,78,90]],
  'leg-press': [horizontalPress, ['좌석',78,87,66], ['발판',144,73,43]],
  'pec-deck': [butterfly, ['팔 받침',27,61,41], ['손잡이',137,73,95]],
  'abdominal-machine': [abdominal, ['손잡이',106,44,24], ['상체 패드',123,60,83]],
  'shoulder-press': [press(true), ['등받이',73,53,49], ['손잡이',123,38,25]],
  'chest-press': [press(false), ['등받이',73,53,39], ['손잡이',130,60,78]],
  'total-thigh': [multiHip, ['회전축',106,60,45], ['패드',133,95,110]],
  'belt-vibration-massager': [belt, ['벨트',31,72,50], ['진동부',135,44,23]],
  'seated-row': [row, ['가슴 패드',90,56,35], ['손잡이',115,60,79]],
  'plate-chest-press-a': [leverPress(-5,true), ['발 롤러',29,81,57], ['원판',145,72,45]],
  'flat-barbell-bench-press': [benchPress, ['바벨',66,48,26], ['벤치',94,95,110]],
  'roman-chair': [romanChair, ['발 롤러',55,88,61], ['골반 패드',121,57,34]],
  'plate-incline-press': [leverPress(24), ['손잡이',72,62,38], ['경사 벤치',113,76,99]],
  'plate-chest-press-b': [leverPress(0), ['벤치',52,96,68], ['원판',145,67,42]],
  'smith-machine': [smith(0), ['레일',44,81,102], ['레일 바',110,55,35]],
  'smith-machine-adjustable-bench': [smith(45), ['레일',44,81,102], ['등받이',98,73,90]],
  'squat-rack': [rack, ['받침대',32,92,110], ['바 걸이',137,46,27]],
  'leg-press-45': [sled, ['발판',94,46,31], ['경사 레일',103,93,115]],
  'pull-up-dip-station': [station, ['턱걸이 바',43,23,37], ['팔 받침',127,61,86]],
  'cable-crossover': [cables, ['도르래',44,25,41], ['손잡이',116,74,94]],
  'sissy-squat-bench': [sissy, ['발 롤러',74,93,68], ['다리 패드',122,51,28]],
  'hack-squat': [hack, ['어깨 패드',100,38,23], ['등받이',95,67,100]],
  'dumbbell-bench-press': [bench()+dumbbell(47,53,-15)+dumbbell(134,53,15), ['덤벨',47,53,27], ['벤치',116,96,111]],
  'dumbbell-shoulder-press': [bench(60)+dumbbell(49,48,-10), ['덤벨',49,48,26], ['등받이',94,54,77]],
  'dumbbell-one-arm-row': [bench()+dumbbell(99,50,-10), ['벤치',54,95,68], ['덤벨',99,50,33]]
};
drawings['dumbbell-lateral-raise'] = drawings.dumbbells;
drawings['stationary-bike'] = drawings['upright-bike'];
drawings.stepmill = drawings['lexco-stair-climber'];
drawings['stair-climber-m650sd'] = drawings.stepmill;
drawings['treadmill-lt7xl'] = drawings['treadmill-m990t'] = drawings.treadmill;

function callout([name,x,y,labelY],right) {
  const center = right ? 208 : -28;
  const start = right ? 176 : 4;
  const line = `M${start} ${labelY}H${start + (right?-10:10)}L${x} ${y}`;
  return path(line,'none',4,'white') + path(line,'none',1.6,dark) +
    `<g stroke-width="1.5" stroke="#76569b">` + dot(x,y,5,'white') + dot(x,y,2.3,'#76569b') +
    box(center-31,labelY-12,62,24,12,'white') + '</g>' +
    `<text x="${center}" y="${labelY+4}" fill="${ink}" stroke="none" text-anchor="middle" font-size="12" font-weight="700">${name}</text>`;
}

export function equipmentArt(id, annotated=false) {
  if (!Object.hasOwn(drawings,id)) return '';
  const [art,left,right] = drawings[id];
  const accessible = annotated ? `role="img" aria-label="기구 외형 예시 · ${left[0]}, ${right[0]}"` : 'aria-hidden="true"';
  const labels = annotated ? callout(left,false) + callout(right,true) : '';
  return `<svg class="equipment-art" ${accessible} viewBox="${annotated ? '-66 -8 312 160' : '0 0 180 144'}"
    fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="90" cy="131" rx="77" ry="7" fill="#7547a023" stroke="none"/>
    ${art}${labels}</svg>`;
}
