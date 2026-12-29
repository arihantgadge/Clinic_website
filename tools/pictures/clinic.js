// The clinic on the home page: a small room, open in front, with a chair for each dentist. Every patient is a tooth.
// The room itself is one empty picture. Over each chair lies a short film: somebody drops in, sits there, and hops away again.
// public/js/room.js plays it at the times that are booked, so the picture shows which chair is free.

// Where we look from, for a picture that is 5 wide and 7 high. The room fills its upper part, the card of the day lies on the rest.
const WAY = [0.462, 0.470, 0.752];
const EYE = 15;
const TO = [0.10, -1.16, 0.1];
const FROM = TO.map((v, i) => v + WAY[i] * EYE);
const LENS = 0.336;
const SIZE = [1000, 1400];

// Each part of a film, in seconds. public/js/room.js knows the same numbers.
export const PARTS_OF_FILM = { sits: 1.1, goes: 3.5, ends: 4.4 };

const ROOM = (chairs) => `
uniform float uTime; uniform float uStep;
#define TILE 40.
#define PAPER 41.
#define FRAME_ 42.
#define GROUND 43.
#define BULB 44.
#define CHEEK 45.
#define BIB 46.
#define PAD 47.
#define SHINY 48.
const float SITS=${PARTS_OF_FILM.sits.toFixed(2)},GOES=${PARTS_OF_FILM.goes.toFixed(2)};
const float A=.72; // How far the back of a chair leans.
float up,squash,spin,dip,swing,lit,tool,wink,nod,gone;
float ease(float a,float b){ return smoothstep(a,b,uTime); }
float bubble3(vec3 p,vec3 c,float r){ return length(p-c)-r; }
// The patient: a tooth with a face and a bib. p is measured from the middle of the tooth, in its own size.
vec2 patient(vec3 p){
  vec2 r=vec2(tooth(p),ENAMEL);
  vec3 e=vec3(abs(p.x)-.225,p.y-.27,p.z-.515); r=U(r,vec2(ell(e,vec3(.072,.102*wink,.052)),DARK));
  vec3 s=p-vec3(0.,.150,.535); float arc=length(vec2(length(s.xy)-.125,s.z))-.025; r=U(r,vec2(smax(arc,s.y+.040,.02),DARK));
  r=U(r,vec2(ell(vec3(abs(p.x)-.40,p.y-.13,p.z-.455),vec3(.085,.058,.045)),CHEEK));
  float bib=box2(p.xy-vec2(0.,-.255),vec2(.34,.19),.12); float skin=abs(tooth(vec3(p.x,p.y,p.z))-.035)-.014; bib=smax(max(skin,-p.z+.12),bib,.02);
  r=U(r,vec2(bib*.7,BIB)); return r;
}
// A chair whose patient looks towards us. side: -1 for the left one, 1 for the right one. busy: this one is in the film.
vec2 seat(vec3 p,float side,bool busy){
  float low=busy?dip:0.; vec3 q=p; q.y+=low;
  float cushion=box(q-vec3(0.,.55,.10),vec3(.36,.090,.32),.085);
  vec3 b=q-vec3(0.,.58,-.16); b.yz*=rot(A); cushion=smin(cushion,box(b-vec3(0.,.40,-.02),vec3(.35,.50,.080),.078),.10);
  vec3 l=q-vec3(0.,.54,.38); l.yz*=rot(-.62); cushion=smin(cushion,box(l-vec3(0.,-.01,.25),vec3(.31,.070,.30),.066),.09); vec2 r=vec2(cushion,SEAT);
  float pad=box(b-vec3(0.,.44,.060),vec3(.245,.36,.030),.028); pad=max(pad,.014-abs(b.y-.44)); pad=min(pad,box(l-vec3(0.,.062,.26),vec3(.215,.020,.225),.018)); pad=min(pad,box(q-vec3(0.,.645,.15),vec3(.245,.020,.18),.018)); r=U(r,vec2(pad*.9,PAD));
  r=U(r,vec2(box(b-vec3(0.,1.03,.015),vec3(.215,.125,.085),.075),SEAT));
  float shell=box(q-vec3(0.,.435,.10),vec3(.32,.050,.29),.045); shell=smin(shell,box(b-vec3(0.,.40,-.125),vec3(.29,.46,.042),.04),.08); shell=smin(shell,box(l-vec3(0.,-.095,.22),vec3(.25,.036,.24),.03),.08); r=U(r,vec2(shell,WHITE));
  float post=cyl(p-vec3(0.,.22,.06),.20,.115,.03); post=smin(post,box(p-vec3(0.,.045,.08),vec3(.30,.045,.36),.04),.10); r=U(r,vec2(post,WHITE));
  vec3 a=vec3(abs(q.x)-.425,q.y,q.z); r=U(r,vec2(cap(a,vec3(0.,.74,-.10),vec3(0.,.74,.30),.043),SEAT)); r=U(r,vec2(min(cap(a,vec3(0.,.72,.02),vec3(-.05,.47,.04),.024),cap(a,vec3(0.,.72,.22),vec3(-.05,.47,.10),.022)),CHROME));
  // The lamp stands behind the chair and turns over the patient.
  float on=busy?swing:0.; vec3 o=p-vec3(side*.62,0.,-.52); const float H=1.84; r=U(r,vec2(min(cap(o,vec3(0.,.02,0.),vec3(0.,H,0.),.030),cyl(o-vec3(0.,.03,0.),.03,.15,.02)),CHROME)); r=U(r,vec2(length(o-vec3(0.,H,0.))-.060,TEAL));
  vec3 t=o-vec3(0.,H,0.); t.xz*=rot(mix(side*.35,-side*.86,on));
  vec3 dir=vec3(0.,.12,.62); r=U(r,vec2(cap(t,vec3(0.),dir,.023),CHROME)); vec3 h=t-dir-vec3(0.,-.07,.10); h.yz*=rot(.30);
  r=U(r,vec2(cyl(h,.045,.190,.035),WHITE)); r=U(r,vec2(cyl(h-vec3(0.,-.045,0.),.010,.145,.008),busy?BULB:WHITE)); r=U(r,vec2(length(t-dir)-.042,TEAL));
  if(busy&&uTime>=0.&&gone<.5){
    vec3 c=b-vec3(0.,.56,.335); c.yz*=rot(-A); c.y-=up; c.yz*=rot(A*smoothstep(1.6,.0,up)); c.xy*=rot(spin); c.xz*=rot(nod); float far=length(c)-.64; if(far>.12) r=U(r,vec2(far,ENAMEL)); else {
    c.y+=.50*(1.-squash)*1.02; c/=vec3(2.-squash,squash,2.-squash); const float K=.50; vec2 m=patient(c/K); m.x*=K*.86; r=U(r,m); }
  }
  // A small mirror looks at the tooth. It is larger than a real one, or nobody would know it on a phone.
  if(busy&&tool>.02){ vec3 m=q-vec3(-side*.39+.05*sin(uTime*2.6),1.20+.035*sin(uTime*5.2),.46); m.xy*=rot(-side*.92); m.yz*=rot(.35); float k=tool; m/=k;
    vec2 g=vec2(cyl(vec3(m.x,m.z,m.y),.016,.128,.014),WHITE); g=U(g,vec2(cyl(vec3(m.x,m.z-.012,m.y),.010,.104,.006),SHINY)); g=U(g,vec2(cap(m,vec3(-side*.115,-.03,0.),vec3(-side*.36,-.20,0.),.018),CHROME)); g=U(g,vec2(cap(m,vec3(-side*.33,-.18,0.),vec3(-side*.53,-.31,0.),.040),TEAL)); r=U(r,vec2(g.x*k*.9,g.y)); }
  if(busy&&uTime>GOES){ float s=ease(GOES+.10,GOES+.32)*(1.-ease(GOES+.58,GOES+.86)); if(s>.02) r=U(r,vec2(min(min(star4(p-vec3(-.20,1.16,.30),.20*s),star4(p-vec3(.26,.98,.36),.13*s)),star4(p-vec3(.10,1.42,.10),.10*s)),GLINT)); }
  return r;
}
// The chairs are turned towards us, and a little larger than life.
const float LARGE=1.24;
vec2 near(vec3 p,float side,bool busy){
  float far=length(max(vec2(length(p.xz)-1.98,abs(p.y-(busy?2.5:1.30))-(busy?2.5:1.30)),0.)); if(far>.12) return vec2(far,WHITE);
  p.xz*=rot(.20); p/=LARGE; vec2 r=seat(p,side,busy); return vec2(r.x*LARGE,r.y);
}
vec2 leafAt(vec3 p,float turn,float lean,float k){ p.xz*=rot(turn); p.yz*=rot(lean); return vec2(leaf((p-vec3(0.,k,0.))/k)*k,LEAF); }
vec2 map(vec3 w){
  vec2 r=vec2(smin(w.y+.34,w.z+5.2,2.4)*.95,GROUND);
  float far=box(w-vec3(0.,1.10,-.10),vec3(2.70,1.60,2.10),.05); if(far>.20) { r=U(r,vec2(far,PAPER)); if(uTime<0.||uStep<.5) return r; }
  // The floor and two walls, open in front and on the right.
  r=U(r,vec2(box(w-vec3(.04,-.17,.04),vec3(2.46,.17,1.86),.09),WHITE)); r=U(r,vec2(box(w-vec3(.06,.005,.06),vec3(2.32,.02,1.72),.015),TILE));
  float wall=box(w-vec3(.04,1.22,-1.76),vec3(2.46,1.28,.075),.055); float left=box(w-vec3(-2.36,1.22,.04),vec3(.075,1.28,1.86),.055);
  vec2 hole=vec2(w.z-.30,w.y-1.36); float win=box2(hole,vec2(.82,.70),.10); left=smax(left,-win,.03);
  r=U(r,vec2(min(wall,left),PAPER)); r=U(r,vec2(max(abs(win+.02)-.040,abs(w.x+2.36)-.105),WHITE)); r=U(r,vec2(max(min(abs(hole.x),abs(hole.y))-.022,max(win,abs(w.x+2.36)-.05)),WHITE)); r=U(r,vec2(max(abs(w.x+2.49)-.03,win-.02),SKY));
  r=U(r,vec2(box(w-vec3(-2.24,.62,.30),vec3(.10,.030,.92),.025),WHITE));
  // The clock. Its hands are drawn by the page.
  vec3 c=w-vec3(-.86,1.80,-1.655); r=U(r,vec2(cyl(c.xzy,.045,.430,.03),TEAL)); r=U(r,vec2(cyl((c-vec3(0.,0.,.030)).xzy,.030,.375,.012),WHITE));
  float a=atan(c.x,c.y),n=floor(a/(PI/6.)+.5)*(PI/6.); vec2 d=c.xy; d*=rot(-n); r=U(r,vec2(box(vec3(d.x,d.y-.310,c.z-.060),vec3(.013,.034,.008),.006),TEAL));
  // A sign with a tooth on it.
  vec3 s=w-vec3(1.80,1.72,-1.66); r=U(r,vec2(box(s,vec3(.36,.40,.040),.035),FRAME_)); r=U(r,vec2(max(tooth(vec3(s.xy*vec2(1.,1.)-vec2(0.,.035),0.)/.27)*.27,abs(s.z-.045)-.020)*.8,GOLD));
  // A cabinet under the clock with a glass and brushes in it.
  vec3 g=w-vec3(-.34,.36,-1.42); r=U(r,vec2(box(g,vec3(.34,.35,.24),.04),WHITE)); r=U(r,vec2(box(vec3(g.x,abs(g.y)-.16,g.z-.245),vec3(.27,.125,.012),.012),MINT)); r=U(r,vec2(length(vec3(g.x,abs(g.y)-.16,g.z-.27))-.028,TEAL));
  vec3 u=w-vec3(-.44,.72,-1.42); r=U(r,vec2(smax(cone(u,vec3(0.,0.,0.),vec3(0.,.17,0.),.070,.085),abs(u.y-.09)-.10,.01),PEACH)); for(int i=uZero;i<2;i++){ vec3 v=u-vec3(i==0?-.02:.03,.12,0.); v.xy*=rot(i==0?-.22:.26); r=U(r,vec2(cap(v,vec3(0.),vec3(0.,.28,0.),.014),i==0?TEAL:WHITE)); r=U(r,vec2(box(v-vec3(.022,.30,0.),vec3(.030,.050,.018),.01),i==0?WHITE:TEAL)); }
  // A plant in the corner.
  vec3 o=w-vec3(-1.98,0.,-1.36); if(length(o-vec3(0.,.7,0.))-.95<.15){ r=U(r,vec2(smax(cone(o,vec3(0.,.02,0.),vec3(0.,.34,0.),.13,.185),abs(o.y-.18)-.17,.02),PEACH));
    for(int i=uZero;i<8;i++){ float f=float(i); r=U(r,leafAt(o-vec3(0.,.30,0.),f*2.4+.3,.20+.12*mod(f,3.),.42+.07*mod(f*1.7,2.))); } }
  ${chairs === 2 ? `r=U(r,near(w-vec3(-1.10,.02,.24),-1.,uStep<1.5&&uStep>.5)); r=U(r,near(w-vec3(1.12,.02,.30),1.,uStep>1.5));` : `r=U(r,near(w-vec3(.78,.02,.30),1.,uStep>.5));
  // Where one dentist works, a bench stands on the other side.
  vec3 y=w-vec3(-1.42,.02,.36); y.xz*=rot(.95); float soft=smin(box(y-vec3(0.,.34,.02),vec3(.70,.12,.30),.10),box(y-vec3(0.,.66,-.27),vec3(.70,.34,.10),.09),.06); r=U(r,vec2(soft,SEAT)); vec3 z=vec3(abs(y.x)-.55,y.y-.12,abs(y.z)-.20); r=U(r,vec2(cap(z,vec3(0.,.10,0.),vec3(0.,-.09,0.),.030),WHITE));
  vec3 x=y-vec3(-.38,.62,.02); x.xy*=rot(.20); x.yz*=rot(.24); r=U(r,vec2(box(x,vec3(.20,.20,.07),.065),PEACH));`}
  return r;
}`;

const READY = `
float hop(float a,float b,float h){ float t=clamp((uTime-a)/(b-a),0.,1.); return 4.*h*t*(1.-t); }
void ready(){
  float fall=clamp(uTime/.44,0.,1.),rise=clamp((uTime-GOES-.16)/.56,0.,1.);
  up=4.6*(1.-fall*fall)+hop(.44,.70,.10)+hop(.70,.86,.03)+4.8*rise*rise*(.45+.55*rise);
  float hit=exp(-9.*max(0.,uTime-.44))*sin(26.*max(0.,uTime-.44)); float bow=ease(GOES,GOES+.14)*(1.-ease(GOES+.14,GOES+.24));
  squash=1.-.16*max(hit,0.)*step(.44,uTime)-.13*bow+.07*smoothstep(0.,.3,rise)*step(.001,rise); spin=.55*(1.-fall)*(1.-fall)-.9*rise; dip=.055*max(hit,0.)*step(.44,uTime)+.045*bow;
  float idle=(uTime-SITS)/(GOES-SITS)*2.*PI; float calm=ease(.95,SITS)*(1.-ease(GOES,GOES+.05)); nod=.10*sin(idle)*calm; wink=max(.10,1.-smoothstep(.055,.0,abs(uTime-2.35))*.95);
  swing=ease(.62,1.05)*(1.-ease(GOES-.02,GOES+.22)); lit=ease(.95,1.1)*(1.-ease(GOES-.05,GOES+.05)); tool=ease(.80,1.08)*(1.-ease(GOES-.06,GOES+.12)); gone=(rise>=1.||uTime<0.)?1.:0.;
}`;

const PAINT = `void paint(float m,vec3 p,inout Mat k){
  if(m==GROUND) k=Mat(mix(vec3(.36,.76,.73),vec3(1.,.70,.55),smoothstep(-2.2,6.4,p.x+.55*p.z)),1.,0.,.0,.5,vec3(0.));
  if(m==TILE){ vec2 g=abs(fract(p.xz/.58+vec2(.10,.06))-.5); float line=smoothstep(.488,.478,max(g.x,g.y)); float odd=mod(floor(p.x/.58+.10+.5)+floor(p.z/.58+.06+.5),2.); k=Mat(mix(vec3(.42,.66,.64),mix(vec3(.90,.94,.925),vec3(.70,.85,.83),odd),line),1.,0.,.05,.10,vec3(0.)); }
  if(m==PAPER){ bool rail=abs(p.y-.92)<.022&&p.y<2.4; vec3 low=vec3(.10,.47,.46),high=vec3(.66,.865,.84); k=Mat(p.y>2.46?vec3(.93,.95,.94):rail?vec3(.93,.95,.94):p.y<.92?low:high,1.,0.,.02,.4,vec3(0.)); if(p.z>1.86||p.x>2.46||p.x<-2.43||p.z<-1.83) k.a=vec3(.93,.95,.94); }
  if(m==PAD) k=Mat(vec3(.075,.50,.48),1.,0.,.05,.22,vec3(0.));
  if(m==FRAME_) k=Mat(vec3(.95,.93,.88),1.,0.,.05,.1,vec3(0.));
  if(m==SKY) k=Mat(vec3(.5),1.,0.,.03,.2,mix(vec3(1.,.98,.93),vec3(.70,.93,1.),smoothstep(.7,2.1,p.y))*1.25);
  if(m==BULB) k=Mat(vec3(.9),1.,0.,.04,.2,vec3(1.,.95,.84)*6.*lit);
  if(m==SHINY){ float s=((uStep>1.5?-p.x:p.x)*.55+p.y)*3.1+(p.x<0.?.74:.22); float shine=smoothstep(.030,.018,abs(fract(s)-.5)-.10)+smoothstep(.030,.018,abs(fract(s-.20)-.5)-.02); k=Mat(vec3(.5),1.,0.,.03,.1,mix(vec3(.30,.72,.80),vec3(.95,1.,1.),clamp(shine,0.,1.))*1.05); }
  if(m==CHEEK) k=Mat(vec3(.96,.50,.42),1.,0.,.03,.3,vec3(0.));
  if(m==BIB) k=Mat(uStep>1.5?vec3(.16,.60,.60):vec3(.97,.56,.42),1.,0.,.03,.35,vec3(0.));
}`;

// A lamp high on the left, warm light from the right, and a soft sky above the open room.
const LIGHT = `
vec4 back(vec2 at){ return vec4(.33,.68,.655,1.); }
vec3 env(vec3 d){
  vec3 wall=mix(vec3(.60,.82,.80),vec3(1.,.86,.78),smoothstep(-.7,.9,d.x)); vec3 c=mix(wall*.12,wall*.46,smoothstep(-.4,.9,d.y));
  c+=vec3(1.,.965,.91)*19.*panel(d,normalize(vec3(.62,.86,.50)),vec3(0.,0.,1.),vec2(.21,.18),.05); c+=vec3(1.,.88,.76)*1.5*panel(d,normalize(vec3(.92,.42,.30)),vec3(0.,1.,0.),vec2(.35,.7),.10); return c;
}
`;

const scene = (chairs, more) => ({ room: LIGHT, map: ROOM(chairs), ready: READY, paint: PAINT, steps: 340, from: FROM, to: TO, lens: LENS, focus: EYE - 0.4, open: 0.02, clean: true, ...more });
const empty = (chairs) => scene(chairs, { width: SIZE[0] * 1.5, height: SIZE[1] * 1.5, passes: 60, out: [[1000, 1400, 0.84], [600, 840, 0.82]], time: -1, step: 0 });
// part: the piece of the whole picture that the film covers: left, top, width and height.
export const PIECES = { 'room-1': [90, 0, 400, 650], 'room-2': [456, 0, 410, 740], 'room-0': [412, 0, 410, 730] };
const guest = (name, chairs, step) => {
  const [x, y, width, height] = PIECES[name];
  return scene(chairs, { width, height, passes: 60, part: [x, SIZE[1] - y - height, ...SIZE], out: [[width, height, 0.86]], step, film: { seconds: PARTS_OF_FILM.ends, still: PARTS_OF_FILM.sits, passes: 24, jump: 15 } });
};

export const CLINIC = {
  room: empty(2),
  'room-1': guest('room-1', 2, 1),
  'room-2': guest('room-2', 2, 2),
  'room-one': empty(1),
  'room-0': guest('room-0', 1, 1),
};
// The same way of looking, for the hands of the clock: where a point of the room lies in the picture, from 0 to 1.
export function seenAt([x, y, z]) {
  const f = TO.map((v, i) => (v - FROM[i]) / EYE);
  const norm = (v) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  const ahead = norm(f);
  const right = norm(cross(ahead, [0, 1, 0]));
  const top = cross(right, ahead);
  const p = [x - FROM[0], y - FROM[1], z - FROM[2]];
  const deep = dot(p, ahead);
  const [u, v] = [dot(p, right) / deep / LENS, dot(p, top) / deep / LENS];
  return [(u * SIZE[1] / SIZE[0] + 1) / 2, (1 - v) / 2];
}
