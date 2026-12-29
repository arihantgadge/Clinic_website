// The three on the sign in page: a patient, somebody from the front desk and the dentist. Each is a tooth, as in the picture of the clinic.
// Two more stand beside the reviews and beside Instagram.
import { NO_ROOM } from './sets.js';

export const FACE = `
#define CHEEK 45.
#define BIB 46.
#define CORAL 47.
#define SUN 48.
vec2 face(vec3 p){
  vec2 r=vec2(tooth(p),ENAMEL);
  r=U(r,vec2(ell(vec3(abs(p.x)-.225,p.y-.27,p.z-.515),vec3(.072,.102,.052)),DARK));
  vec3 s=p-vec3(0.,.150,.535); float arc=length(vec2(length(s.xy)-.125,s.z))-.025; r=U(r,vec2(smax(arc,s.y+.040,.02),DARK));
  return U(r,vec2(ell(vec3(abs(p.x)-.40,p.y-.13,p.z-.455),vec3(.085,.058,.045)),CHEEK));
}
// A thin layer on the front of the tooth, cut out along a flat shape.
float worn(vec3 p,float shape,float thick){ return smax(max(abs(tooth(p)-thick)-.014,-p.z+.05),shape,.02)*.7; }
// A star with five points and a heart, both flat shapes with soft edges.
float star5(vec2 p,float r,float rf){
  const vec2 k1=vec2(.809016994,-.587785252); const vec2 k2=vec2(-k1.x,k1.y);
  p.x=abs(p.x); p-=2.*max(dot(k1,p),0.)*k1; p-=2.*max(dot(k2,p),0.)*k2; p.x=abs(p.x); p.y-=r;
  vec2 ba=rf*vec2(-k1.y,k1.x)-vec2(0.,1.); float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);
  return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
float heart(vec2 p){
  p.x=abs(p.x);
  if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355339;
  return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);
}
float thick(float flat_,float z,float h,float r){ vec2 w=vec2(flat_+r,abs(z)-h+r); return min(max(w.x,w.y),0.)+length(max(w,0.))-r; }
vec3 turned(vec3 p){ p.y-=.04; p.xz*=rot(.30); p/=1.22; return p; }
`;
export const facePaint = `void paint(float m,vec3 p,inout Mat k){
  if(m==CHEEK) k=Mat(vec3(.96,.50,.42),1.,0.,.03,.3,vec3(0.));
  if(m==BIB) k=Mat(vec3(.97,.52,.38),1.,0.,.03,.35,vec3(0.));
  if(m==SUN) k=Mat(vec3(1.,.62,.08),1.,0.,.05,.22,vec3(0.));
  if(m==CORAL) k=Mat(vec3(.96,.30,.30),1.,0.,.04,.22,vec3(0.));
}`;
const scene = (map) => ({ width: 1200, height: 1200, passes: 100, out: [[560, 560, 0.88], [160, 160, 0.92]], room: NO_ROOM, from: [0, 1.0, 9], to: [0, 0.02, 0], lens: 0.185, focus: 8.4, open: 0.01, paint: facePaint, map: FACE + map });

export const PEOPLE = {
  // With a bib, and the ticket with the number.
  'who-patient': scene(`vec2 map(vec3 w){
    vec3 p=turned(w); vec2 r=face(p); r=U(r,vec2(worn(p,box2(p.xy-vec2(0.,-.235),vec2(.39,.23),.13),.035),BIB));
    vec3 t=w-vec3(1.02,-.42,.78); t.xy*=rot(.22); t.xz*=rot(-.24); float card=box(t,vec3(.38,.25,.035),.04); card=smax(card,.085-length(vec2(abs(t.x)-.38,t.y)),.015); r=U(r,vec2(card,TEAL));
    r=U(r,vec2(box(t-vec3(-.02,.055,.040),vec3(.17,.035,.012),.02),WHITE)); r=U(r,vec2(box(t-vec3(-.07,-.070,.040),vec3(.12,.028,.012),.02),WHITE));
    r.x*=.92; return r; }`),
  // With a headset.
  'who-staff': scene(`vec2 map(vec3 w){
    vec3 p=turned(w); vec2 r=face(p);
    vec3 h=p-vec3(0.,.22,.0); float band=length(vec2(length(h.xy*vec2(1.,1.03))-.80,max(abs(h.z)-.055,0.)))-.045; r=U(r,vec2(smax(band,-h.y-.02,.02)*.9,TEAL));
    vec3 e=vec3(abs(p.x)-.755,p.y-.20,p.z); r=U(r,vec2(cyl(e.yxz,.085,.205,.06),GOLD)); r=U(r,vec2(cyl((e-vec3(-.075,0.,0.)).yxz,.05,.19,.045),MINT));
    float mic=min(cap(p,vec3(-.80,.10,.10),vec3(-.70,-.13,.50),.026),cap(p,vec3(-.70,-.13,.50),vec3(-.42,-.17,.68),.026)); r=U(r,vec2(mic,CHROME)); r=U(r,vec2(ell(p-vec3(-.35,-.165,.70),vec3(.105,.070,.070)),DARK));
    r.x*=1.; return r; }`),
  // With the round mirror on the forehead and a small one in front.
  'who-doctor': scene(`vec2 map(vec3 w){
    vec3 p=turned(w); vec2 r=face(p);
    float strap=max(abs(tooth(p)-.022)-.020,abs(p.y-.505-.05*p.z)-.050); r=U(r,vec2(strap*.7,TEAL));
    vec3 m=p-vec3(.02,.60,.66); m.yz*=rot(-.30); float d=length(m.xy); r=U(r,vec2(max(abs(length(vec3(m.xy,m.z-1.10))-1.10)-.014,max(d-.225,abs(m.z)-.10)),MIRROR)); r=U(r,vec2(length(vec2(d-.225,m.z-.022))-.026,CHROME)); r=U(r,vec2(length(m-vec3(0.,0.,-.05))-.055,GOLD));
    r=U(r,vec2(worn(p,box2(p.xy-vec2(0.,-.33),vec2(.44,.17),.10),.035),MINT)); r=U(r,vec2(length(vec3(p.x,abs(p.y+.33)-.075,p.z-.50))-.026,WHITE));
    vec3 q=w-vec3(1.02,-.16,.72); q.xy*=rot(-.20); vec3 g=q-vec3(0.,.62,0.); g.yz*=rot(-.25); r=U(r,vec2(max(length(g.xy)-.200,abs(g.z)-.012),MIRROR)); r=U(r,vec2(length(vec2(length(g.xy)-.200,g.z))-.024,CHROME)); r=U(r,vec2(cap(q,vec3(0.,.42,0.),vec3(0.,.02,0.),.026),CHROME)); r=U(r,vec2(cap(q,vec3(0.,.0,0.),vec3(0.,-.62,0.),.062),TEAL));
    r.x*=.95; return r; }`),
  // Five gold stars over a happy tooth.
  'say-stars': scene(`vec2 map(vec3 w){
    vec3 q=w; q.y+=.34; vec3 p=turned(q); vec2 r=face(p);
    for(int i=0;i<5;i++){ float a=float(i-2); vec3 s=w-vec3(a*.52,1.06-.105*a*a,.30-.05*a*a); s.xy*=rot(a*.20); float big=.235+.030*(2.-abs(a)); r=U(r,vec2(thick(star5(s.xy,big,.50),s.z,.085,.045)*.8,SUN)); }
    r.x*=.9; return r; }`),
  // A tooth with a phone, and a heart that has just left it.
  'say-photo': scene(`vec2 map(vec3 w){
    vec3 q=w; q.x+=.30; q.y+=.10; vec3 p=turned(q); vec2 r=face(p);
    vec3 t=w-vec3(.78,-.34,.92); t.xy*=rot(-.16); t.xz*=rot(.30); r=U(r,vec2(box(t,vec3(.33,.60,.045),.06),TEAL)); r=U(r,vec2(box(t-vec3(0.,.02,.050),vec3(.27,.49,.012),.03),WHITE));
    vec3 h=t-vec3(0.,-.10,.085); r=U(r,vec2(thick(heart(h.xy/.30)*.30,h.z,.035,.02)*.8,CORAL));
    vec3 g=w-vec3(1.02,.62,.70); g.xy*=rot(-.24); r=U(r,vec2(thick(heart(g.xy/.42)*.42,g.z,.10,.06)*.8,CORAL));
    vec3 k=w-vec3(.62,1.10,.40); k.xy*=rot(.22); r=U(r,vec2(thick(heart(k.xy/.22)*.22,k.z,.06,.035)*.8,CORAL));
    r.x*=.9; return r; }`),
};
