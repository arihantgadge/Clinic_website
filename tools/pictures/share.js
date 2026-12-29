// The picture beside a shared link, for example on WhatsApp. tools/share.js cuts it to size and writes the name of a clinic on it,
// so there is room above the tooth. Some apps show only the square in the middle: everything that counts stands there.
import { FACE, facePaint } from './people.js';
import { tealRoom } from './top.js';

const THINGS = `
// A page of a calendar with a tick on it: a visit is booked.
vec2 calendar(vec3 p){
  vec2 r=vec2(box(p,vec3(.36,.38,.050),.055),WHITE);
  r=U(r,vec2(box(p-vec3(0.,.275,.010),vec3(.365,.110,.052),.05),CORAL));
  vec3 q=vec3(abs(p.x)-.17,p.y-.385,p.z); r=U(r,vec2(cap(q,vec3(0.,-.055,.02),vec3(0.,.055,.02),.028),CHROME));
  vec3 t=p-vec3(-.02,-.13,.060); return U(r,vec2(min(cap(t,vec3(-.135,.015,0.),vec3(-.035,-.090,0.),.034),cap(t,vec3(-.035,-.090,0.),vec3(.165,.135,0.),.034)),TEAL));
}
// A token of the queue.
vec2 ticket(vec3 p){
  float card=box(p,vec3(.40,.25,.040),.045); card=smax(card,.085-length(vec2(abs(p.x)-.40,p.y)),.015); vec2 r=vec2(card,BIB);
  r=U(r,vec2(box(p-vec3(-.03,.060,.045),vec3(.19,.036,.012),.02),WHITE)); return U(r,vec2(box(p-vec3(-.09,-.070,.045),vec3(.13,.030,.012),.02),WHITE));
}
float bubble(vec3 p,vec3 c,float r){ return abs(length(p-c)-r)-.0035; }
vec2 map(vec3 w){
  vec2 r=vec2(cyl(w-vec3(0.,-1.12,0.),.09,1.10,.04),MINT); r=U(r,vec2(cyl(w-vec3(0.,-1.31,0.),.10,1.50,.045),TEAL));
  vec3 t=w-vec3(0.,.05,0.); r=U(r,face(turned(t)));
  vec3 c=w-vec3(-1.17,.00,.58); c.xy*=rot(-.16); c.xz*=rot(-.34); r=U(r,calendar(c));
  vec3 k=w-vec3(1.18,-.16,.62); k.xy*=rot(.20); k.xz*=rot(.32); r=U(r,ticket(k));
  float b=bubble(w,vec3(-1.62,.86,-.50),.15); b=min(b,bubble(w,vec3(1.84,.70,-.40),.17)); b=min(b,bubble(w,vec3(-2.02,-.34,-.20),.10)); b=min(b,bubble(w,vec3(1.98,-.62,.20),.08)); r=U(r,vec2(b*.9,CLEAR));
  r=U(r,vec2(min(length(w-vec3(1.18,-1.13,.62))-.08,length(w-vec3(-1.98,.36,-.9))-.05),ENAMEL));
  r=U(r,vec2(min(star4(w-vec3(.98,.98,.30),.20),star4(w-vec3(1.27,.70,.30),.10)),GLINT));
  r.x*=.9; return r;
}`;

export const SHARE = {
  'share-base': {
    width: 2400, height: 1800, passes: 60, clean: true, out: [[1800, 1350, 0.94]], into: import.meta.dirname, room: tealRoom(0.5, 0.42), steps: 320,
    from: [0, 0.42, 8.6], to: [0, 0.10, 0], lens: 0.420, focus: 8.2, open: 0.03, map: FACE + THINGS, paint: facePaint,
  },
};
