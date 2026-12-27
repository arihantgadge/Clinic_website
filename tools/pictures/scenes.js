// The treatment pictures, one small scene each. The pieces they are built from are in shader.js.
// view: where we look from. Whatever the treatment adds to the mouth is marigold.
const V = [0.40, 0.24, 1];
export const SCENES = {
  tooth: { view: V, map: `vec2 map(vec3 p){ return vec2(tooth(p-vec3(0.,.12,0.)),ENAMEL); }` },
  braces: { view: [0.34, 0.06, 1], map: `
vec2 map(vec3 p){
  vec3 q=p; q.z+=.22*q.x*q.x; float w=.64;
  vec3 s=q; s.x=abs(s.x)-w; vec2 r=vec2(min(front(q-vec3(0.,-.17,0.),vec3(.322,.62,.24)),front(s-vec3(0.,-.13,-.01),vec3(.312,.57,.23))),ENAMEL);
  r=U(r,vec2(gumRow(q,w,.99,.36,1.02,.25),GUM));
  r=U(r,bracket(q-vec3(0.,-.20,.215),1.34,STEEL,GOLD)); r=U(r,bracket(s-vec3(0.,-.20,.20),1.24,STEEL,GOLD));
  float wire=max(length(vec2(q.y+.20,q.z-.435))-.034,abs(q.x)-1.12); return U(r,vec2(wire*.9,STEEL));
}` },
  implant: { view: [0.40, 0.20, 1], map: `
vec2 map(vec3 p){
  vec2 r=vec2(crown((p-vec3(0.,.52,0.))/.90)*.90,ENAMEL); r.x=smax(r.x,-(p.y-.17),.07);
  float post=min(cyl(p-vec3(0.,.02,0.),.20,.19,.03),cyl(p-vec3(0.,-.13,0.),.055,.33,.035)); r=U(r,vec2(post,GOLD));
  return U(r,vec2(screw(p,-.17,-1.10,.30),TITAN));
}` },
  smile: { view: [0.12, 0.02, 1], map: `
// The opening of the mouth: a nearly flat upper edge and a deeper lower one.
float mouth(vec2 p){ float low=length(p-vec2(0.,.98))-1.46; float up=length(p-vec2(0.,3.10))-2.98; return smax(low,-up,.05); }
vec2 map(vec3 p){
  vec3 q=p; q.z+=.24*q.x*q.x; q.y+=.13; float x=abs(q.x); float d=mouth(q.xy);
  float upper=smoothstep(-.05,.10,q.y-.24*x*x-.05);
  float thick=mix(.175,.145,upper)*mix(1.,.34,smoothstep(.30,1.14,x)); thick*=1.-.20*upper*smoothstep(.17,.0,x);
  vec2 r=vec2((length(vec2(d-thick*.80,(q.z-.03)*.90))-thick)*.78,LIP);
  float w=.262,n=clamp(floor(x/w),0.,3.); float inside=d-.05;
  for(float k=0.;k<2.;k++){ float i=min(n+k,3.); vec3 s=vec3(x-(i+.5)*w,q.y,q.z); float low=-.385+(i==0.?0.:i==1.?.042:i==2.?.075:.150); float h=.40;
    r=U(r,vec2(max(front(s-vec3(0.,low+h,-.14+.01*i),vec3(w*.5+.008,h,.17)),(d-.005)*.8),ENAMEL)); }
  float deep=q.z+.44-.40*min(1.,x*x/1.10); return U(r,vec2(max(inside,abs(deep)-.05)*.7,PULP));
}` },
  // A molar with a mouth mirror behind it, which really reflects the tooth.
  consultation: { view: [0.30, 0.22, 1], map: `
vec2 map(vec3 p){
  vec2 r=vec2(tooth((p-vec3(-.36,.10,.28))/.90)*.90,ENAMEL);
  vec3 q=p-vec3(.48,.36,-.42); q.xz*=rot(-.30); q.yz*=rot(.03);
  float a=length(vec2(length(q.xy)-.62,q.z))-.062; float back=max(length(q.xy)-.62,abs(q.z+.02)-.035);
  r=U(r,vec2(min(a,back)*.95,STEEL)); r=U(r,vec2(max(length(q.xy)-.58,abs(q.z-.022)-.012),MIRROR));
  vec3 u=normalize(vec3(.62,-1.,.02)); vec3 e=u*.66; r=U(r,vec2(cap(q,e,u*1.02,.046),STEEL)); r=U(r,vec2(cone(q,u*1.02,u*1.16,.05,.082),STEEL)); 
  r=U(r,vec2(cap(q,u*1.20,u*1.92,.086),GOLD)); return r;
}` },
  // A lower jaw in a clear tray.
  aligners: { steps: 520, view: [0.10, 0.62, 1], map: `
vec2 map(vec3 p){
  vec3 b=bend(p-vec3(0.,.02,.05),.80,.20); float ends=abs(b.x)-2.02;
  float t=smax(jaw(b,.40,7.),ends,.04); vec2 r=vec2(t,ENAMEL);
  float gum=box2(b.yz-vec2(-.30,0.),vec2(.27,.21),.15); gum=smax(gum,ends-.10,.16)-.006*cos(b.x*31.4)*step(abs(b.x),1.)*smoothstep(-.45,-.10,b.y); r=U(r,vec2(gum*.62,GUM));
  vec3 c=b-vec3(0.,.30,0.); float tray=jaw(c,.40,7.)/.55-.060; float sheet=max(abs(tray)-.004,max(-(c.y+.02),ends-.05)); r=U(r,vec2(sheet*.42,CLEAR));
  float rim=max(length(vec2(max(abs(tray)-.004,0.),c.y+.02))-.016,ends-.05); r=U(r,vec2(rim*.45,DROP));
  return r;
}` },
  // The same jaw with a retainer: a plate behind the teeth and one wire in front.
  retainer: { view: [0.10, 0.78, 1], map: `
vec2 map(vec3 p){
  vec3 b=bend(p-vec3(0.,.02,.05),.80,.20); float ends=abs(b.x)-2.02;
  vec2 r=vec2(smax(jaw(b,.40,7.),ends,.04),ENAMEL);
  float gum=box2(b.yz-vec2(-.30,0.),vec2(.27,.21),.15); gum=smax(gum,ends-.10,.16); r=U(r,vec2(gum*.62,GUM));
  float plate=box2(b.yz-vec2(.03,-.27),vec2(.13,.20),.07); plate=smax(plate,ends+.25,.10); r=U(r,vec2(plate*.7,GOLD));
  float wire=max(length(vec2(b.y-.20,b.z-.165))-.032,abs(b.x)-1.02); vec3 c=vec3(abs(b.x)-1.02,b.y-.20,b.z-.165);
  wire=min(wire,cap(c,vec3(0.),vec3(.03,.27,-.10),.032)); wire=min(wire,cap(c,vec3(.03,.27,-.10),vec3(.03,.27,-.36),.032)); wire=min(wire,cap(c,vec3(.03,.27,-.36),vec3(.02,-.10,-.40),.032));
  return U(r,vec2(wire*.8,STEEL));
}` },
  // A scaler at the neck of the tooth, and one clean sparkle.
  scaling: { view: [0.30, 0.18, 1], map: `
vec2 map(vec3 p){
  vec2 r=vec2(tooth((p-vec3(-.24,.02,0.))/.96)*.96,ENAMEL);
  float s=cone(p,vec3(1.02,.52,.62),vec3(.72,-.02,.66),.060,.040); s=min(s,cone(p,vec3(.72,-.02,.66),vec3(.56,-.34,.62),.040,.032)); s=min(s,cone(p,vec3(.56,-.34,.62),vec3(.26,-.30,.60),.032,.012));
  s=min(s,cone(p,vec3(1.12,.70,.605),vec3(1.02,.52,.62),.100,.060)); r=U(r,vec2(s*.9,STEEL));
  float g=cap(p,vec3(1.12,.70,.605),vec3(1.50,1.38,.55),.105); g+=.008*cos(dot(p,normalize(vec3(.38,.68,-.05)))*70.); r=U(r,vec2(g*.8,GOLD));
  return U(r,vec2(star4(p-vec3(-.98,.86,.45),.36),STAR));
}` },
  whitening: { view: [0.34, 0.20, 1], map: `
vec2 map(vec3 p){
  float d=tooth(p-vec3(-.06,.10,0.)); float side=dot(p.xy-vec2(-.02,.10),normalize(vec2(1.,.34)));
  vec2 r=vec2(d,side>0.?ENAMEL:YELLOW); r=U(r,vec2(star4(p-vec3(.86,.92,.35),.40),STAR)); return U(r,vec2(star4(p-vec3(1.12,.42,.30),.22),STAR));
}` },
  // A crown on its way down to the prepared tooth.
  cap: { view: [0.36, 0.16, 1], map: `
vec2 map(vec3 p){
  vec3 c=p-vec3(0.,.66,0.); c.xy*=rot(.16); c.yz*=rot(-.08); float d=crown(c/.96)*.96; d=smax(d,-(c.y+.165),.04); d=smax(d,-ell(c-vec3(0.,-.30,0.),vec3(.42,.46,.33)),.03);
  vec2 r=vec2(d*.9,ENAMEL); vec3 g=c-vec3(0.,-.170,0.); float ring=length(vec2(box2(g.xz,vec2(.455,.360),.25),g.y))-.056; r=U(r,vec2(ring*.9,GOLD));
  vec3 s=p-vec3(0.,-.42,0.); r=U(r,vec2(stump(s,.43,.42),IVORY));
  float gum=box(p-vec3(0.,-.94,0.),vec3(1.04,.31,.60),.30); gum=smin(gum,length(vec2(length(s.xz*vec2(1.,1.12))-.43,s.y+.26))-.07,.14); return U(r,vec2(gum*.8,GUM));
}` },
  denture: { view: [0.12, 0.60, 1], map: `
vec2 map(vec3 p){
  vec3 b=bend(p-vec3(0.,-.02,.05),.84,.18); float ends=abs(b.x)-1.90;
  vec2 r=vec2(smax(jaw(b,.42,6.),ends,.05),ENAMEL);
  float t=abs(b.x),w=t<1.?.2:.30,x=t<1.?t:t-1.; float scallop=.055*pow(.5-.5*cos(2.*PI*x/w),1.4);
  float z=b.z-.05*smoothstep(.1,-.5,b.y); float gum=box2(vec2(b.y,z)-vec2(-.24+scallop*.6,0.),vec2(.30+scallop*.4,.235),.16); gum=smax(gum,ends-.14,.20);
  return U(r,vec2(gum*.60,GUM));
}` },
  child: { view: V, map: `
vec2 map(vec3 p){ vec2 r=vec2(tooth(p-vec3(-.30,.16,-.40)),SOFT); return U(r,vec2(tooth((p-vec3(.52,-.36,.55))/.62)*.62,ENAMEL)); }` },
  xray: { view: [0.34, 0.12, 1], map: `
vec2 map(vec3 p){
  float rim=slab(p,vec3(.98,1.18,.11),.22,.06); rim=smax(rim,-slab(p-vec3(0.,0.,.12),vec3(.86,1.06,.10),.14,.03),.03); vec2 r=vec2(rim*.9,STEEL);
  r=U(r,vec2(slab(p-vec3(0.,0.,.01),vec3(.88,1.08,.055),.15,.02)*.9,DARK));
  float n=clamp(floor(p.x/1.02+.5),-1.,1.); vec2 q=p.xy-vec2(n*1.02,n==0.?.12:.20); float t=tooth(vec3(q,0.)/.70)*.70; t=max(t,box2(p.xy,vec2(.84,1.04),.12));
  float m=t>-.075&&q.y>-.10?GLOW:DIM; if(t<-.155) m=SHADOW; return U(r,vec2(max(t,abs(p.z-.075)-.022)*.8,m));
}` },
  opg: { view: [0.26, 0.14, 1], map: `
vec2 map(vec3 p){
  vec3 b=p; b.z+=.16*p.x*p.x; float rim=slab(b,vec3(1.42,.86,.10),.22,.05); rim=smax(rim,-slab(b-vec3(0.,0.,.11),vec3(1.31,.75,.09),.14,.03),.03); vec2 r=vec2(rim*.8,STEEL);
  r=U(r,vec2(slab(b-vec3(0.,0.,.01),vec3(1.33,.77,.05),.15,.02)*.8,DARK));
  float w=.172,n=clamp(floor(b.x/w),-7.,6.)+.5; float x=b.x-n*w; float a=n*w; float big=smoothstep(3.,5.,abs(n)); float y=b.y+.02-.17*a*a;
  float top=y>0.?1.:-1.; float v=abs(y)-.030; float crownD=box2(vec2(x,v-.095),vec2(.074,.095),.042);
  float rootD=max(abs(x)-mix(.056,.016,clamp((v-.15)/.27,0.,1.)),max(v-.42+.05*big,.12-v)); float t=min(crownD,rootD*.9);
  r=U(r,vec2(max(t,abs(b.z-.070)-.020)*.7,crownD<rootD&&v<.19?GLOW:DIM));
  float bone=abs(length((b.xy-vec2(0.,.66))*vec2(.78,1.))-1.24)-.030; bone=smax(bone,length(b.xy-vec2(0.,-.40))-1.02,.05); return U(r,vec2(max(bone,abs(b.z-.064)-.014)*.7,DIM));
}` },
  metal: { view: [0.40, 0.06, 1], map: `
vec2 map(vec3 p){
  vec3 q=p; q.z+=.16*q.x*q.x; vec3 s=q; s.x=abs(s.x)-.47; vec2 r=vec2(front(s-vec3(0.,-.20,0.),vec3(.468,.80,.33)),ENAMEL);
  r=U(r,vec2(gumRow(vec3(s.x,q.y,q.z),.94,.60,.46,1.02,.34),GUM));
  r=U(r,bracket(s-vec3(0.,-.24,.30),2.05,STEEL,TITAN)); return U(r,vec2(max(length(vec2(q.y+.24,q.z-.635))-.052,abs(q.x)-1.24)*.9,STEEL));
}` },
  ceramic: { view: [0.40, 0.06, 1], map: `
vec2 map(vec3 p){
  vec3 q=p; q.z+=.16*q.x*q.x; vec3 s=q; s.x=abs(s.x)-.47; vec2 r=vec2(front(s-vec3(0.,-.20,0.),vec3(.468,.80,.33)),ENAMEL);
  r=U(r,vec2(gumRow(vec3(s.x,q.y,q.z),.94,.60,.46,1.02,.34),GUM));
  r=U(r,bracket(s-vec3(0.,-.24,.30),2.05,IVORY,ENAMEL)); return U(r,vec2(max(length(vec2(q.y+.24,q.z-.635))-.044,abs(q.x)-1.24)*.9,STEEL));
}` },
  // A bracket that has come off, and the spot where it is fixed again.
  bracket: { view: [0.36, 0.14, 1], map: `
vec2 map(vec3 p){
  vec3 q=p-vec3(-.30,.10,-.10); vec2 r=vec2(incisor(q),ENAMEL);
  r=U(r,vec2(slab(q-vec3(0.,.36,.300),vec3(.215,.20,.060),.08,.03)*.8,GOLD));
  vec3 b=p-vec3(.58,-.26,.55); b.xy*=rot(-.42); b.xz*=rot(.10); r=U(r,bracket(b,1.75,STEEL,TITAN));
  vec3 w=b; w.y+=.12*w.x*w.x; return U(r,vec2(max(length(vec2(w.y,w.z-.285))-.043,abs(w.x)-.74)*.85,STEEL));
}` },
  // A probe at the gum line between two teeth.
  gum: { view: [0.32, 0.20, 1], map: `
vec2 map(vec3 p){
  vec3 s=p; s.x=abs(s.x)-.60; vec2 r=vec2(tooth((s-vec3(0.,.26,0.))/.92)*.92,ENAMEL);
  float c=cos(PI*(abs(p.x)-.60)/.60); float line=.13-.13*c-.06*smoothstep(.2,.7,abs(p.z)); float g=box(p-vec3(0.,-.42,0.),vec3(1.30,.66,.66),.34); g=smax(g,p.y-line,.18); r=U(r,vec2(g*.68,GUM));
  float t=cone(p,vec3(1.10,1.02,1.00),vec3(.50,.42,.92),.054,.038); t=min(t,cone(p,vec3(.50,.42,.92),vec3(.26,.02,.64),.038,.016)); r=U(r,vec2(t*.9,STEEL));
  return U(r,vec2(cap(p,vec3(1.18,1.10,1.01),vec3(1.56,1.48,1.05),.100)*.9,GOLD));
}` },
  fluoride: { view: V, map: `
vec2 map(vec3 p){
  vec2 r=vec2(tooth(p-vec3(-.28,.12,-.20)),ENAMEL); return U(r,vec2(drop(p-vec3(.64,-.46,.58),.43,.02,.98)*.80,DROP));
}` },
  filling: { view: [0.30, 0.86, 1], map: `
vec2 map(vec3 p){
  vec3 q=p-vec3(0.,.10,0.); vec2 r=vec2(tooth(q),ENAMEL); float f=smin(box2(q.xz,vec2(.40,.085),.08),box2(q.xz-vec2(-.05,0.),vec2(.095,.30),.09),.14);
  float g=smax(box(q-vec3(0.,.16,0.),vec3(.66,.47,.54),.33)-.012,f,.05); return U(r,vec2(g*.8,GOLD));
}` },
  // Cut open in front: the cleaned canals are filled and closed.
  rootcanal: { view: [0.38, 0.12, 1], map: `
vec2 map(vec3 p){
  vec3 q=p-vec3(0.,.12,0.); float t=tooth(q); float cut=smax(t,q.z-.06,.03); float deep=tooth(vec3(q.xy,0.)); float skin=.02+.12*smoothstep(-.34,.06,q.y);
  vec2 r=vec2(cut,q.z>.03&&deep<-skin?DENTIN:ENAMEL);
  float bow=.10*sin(clamp((-q.y-.15)*2.4,0.,PI)); vec3 a=vec3(abs(q.x)-bow,q.y,q.z-.05); float c=cone(a,vec3(.17,.08,0.),vec3(.330,-.90,0.),.100,.034);
  c=smin(c,ell(q-vec3(0.,.13,.05),vec3(.30,.17,.12)),.12); return U(r,vec2(c*.8,GOLD));
}` },
  removal: { view: [0.34, 0.30, 1], map: `
vec2 map(vec3 p){
  vec3 t=p-vec3(.04,.52,.05); t.xy*=rot(-.20); vec2 r=vec2(tooth(t/.80)*.80,ENAMEL); vec3 s=p; s.x=abs(s.x)-.98; r=U(r,vec2(tooth((s-vec3(0.,-.44,0.))/.64)*.64,ENAMEL));
  float g=box(p-vec3(0.,-.98,0.),vec3(1.48,.42,.58),.36); float ring=length(vec2(length(p.xz*vec2(1.,1.15))-.42,p.y+.58))-.085; g=smin(g,ring,.12); g=smax(g,-ell(p-vec3(0.,-.56,0.),vec3(.35,.42,.30)),.07);
  return U(r,vec2(g*.78,GUM));
}` },
  // Two straight teeth and the last one, which leans on them.
  wisdom: { view: [0.30, 0.16, 1], map: `
vec2 map(vec3 p){
  float k=.60; vec3 a=p-vec3(p.x<-.42?-.86:.02,.26,.10); vec2 r=vec2(tooth(a/k)*k,ENAMEL); vec3 b=p-vec3(.92,-.10,.14); b.xy*=rot(-.80); r=U(r,vec2(tooth(b/k)*k,YELLOW));
  float line=.16-.05*cos(2.*PI*(p.x+.42)/.88)-.02*p.x; float g=box(p-vec3(.10,-.48,-.22),vec3(1.64,.76,.40),.26); g=smax(g,p.y-line,.12); return U(r,vec2(g*.75,GUM));
}` },
  bridge: { view: [0.32, 0.18, 1], map: `
vec2 map(vec3 p){
  float k=.68,w=.82; vec3 c=p-vec3(0.,.58,0.); float n=clamp(floor(c.x/w+.5),-1.,1.); float d=1e3; for(float i=-1.;i<=1.;i++){ vec3 u=c; u.x-=i*w; float e=crown(u/k)*k; if(i!=0.) e=smax(e,-(u.y+.115),.03); d=smin(d,e,.05); }
  float bar=box(c-vec3(0.,.06,0.),vec3(w,.13,.18),.10); d=smin(d,bar,.06); vec2 r=vec2(d*.85,ENAMEL);
  vec3 g=vec3(abs(c.x)-w,c.y+.120,c.z); float ring=length(vec2(box2(g.xz,vec2(.338,.268),.185),g.y))-.043; r=U(r,vec2(ring*.8,GOLD));
  vec3 s=p; s.x=abs(s.x)-w; r=U(r,vec2(stump(s-vec3(0.,-.36,0.),.31,.32),IVORY)); float gum=box(p-vec3(0.,-.86,0.),vec3(1.44,.32,.56),.31); gum=smin(gum,length(vec2(length(s.xz*vec2(1.,1.12))-.31,s.y+.56))-.06,.12); return U(r,vec2(gum*.8,GUM));
}` },
  // The thin layer, on its way to the front of the tooth.
  veneer: { view: [0.90, 0.20, 1], map: `
vec2 map(vec3 p){
  vec2 r=vec2(incisor(p-vec3(.34,.12,-.40)),YELLOW); vec3 q=p-vec3(.10,.06,.74); q.xz*=rot(.35);
  float v=clamp((q.y-.36)/.62,-1.2,1.2); float inner=.33*(1.-.42*q.x*q.x/.22-.20*v*v)-.10;
  float d=smax(incisor(q),inner-q.z,.035); d=smax(d,-(q.y+.24),.05); return U(r,vec2(d*.8,ENAMEL));
}` },
};
