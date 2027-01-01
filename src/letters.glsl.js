// The vertex shader moves every letter. The position depends only on time,
// so the live page and the exported video are exactly the same.
export const vertex = /* glsl */`
precision highp float;
in vec3 position;
in vec3 aHeart, aNormal, aFlow, aTarget, aCenter;
in vec2 aLook;    // letter size, place on the petal (0 = not a petal)
in vec4 aInfo;   // letter index, kind (0 heart, 1 warm vessel, 2 violet vessel, 3 rose, 4 gold, -1 dust), vessel, gold
in vec4 aMore;   // end of vessel, occlusion, build order, seed
in vec3 aQuote;   // place in the quote, 0 = not used / 1 = text / 2 = first line
in vec4 aPhoto;   // place in the portrait, brightness (-1 = not used)
in float aRole;  // 1 name, 2 floor, 3 small heart, 0 dust
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform float uTime, uFocus, uTile, uBeats[7], uNameBeats[6], uGather, uImplode, uExplode, uName, uThump, uQuote, uPortrait, uPixel, uAperture, uNameY;
out vec2 vQ; out vec3 vColor; flat out float vChar, vBlur, vSize;

float hash(float n){ return fract(sin(n*127.1+aMore.w*311.7)*43758.5453); }
float sat(float x){ return clamp(x,0.,1.); }
float ease(float x){ x=sat(x); return x*x*x*(x*(6.*x-15.)+10.); }
vec2 rot(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(c*v.x-s*v.y,s*v.x+c*v.y); }
float squeeze(float x){ return x<0.?0.:(1.-exp(-x*26.))*exp(-x*5.2)*1.55; }
float bump(float x,float w){ return exp(-x*x/(w*w)); }

const vec3 CENTER=vec3(.02,.08,.0), AXIS=vec3(.0893,-.9927,.0794), NODE=vec3(-.05,.42,.15);

void main(){
  float t=uTime, h1=hash(1.),h2=hash(2.),h3=hash(3.),h4=hash(4.),h5=hash(5.);
  bool dust=aInfo.y<-.5;
  // 1. cloud: letters drift through the dark
  vec3 cloud=vec3(h1*5.6-2.8,h2*7.6-3.5,h3*11.-4.6);
  cloud.z+=t*.42; cloud+=.12*vec3(sin(t*.7+h4*6.3),sin(t*.6+h5*6.3),cos(t*.5+h1*6.3));
  // the cloud winds up into three spiral streams around the place of the heart
  float hy=mix(-2.0,2.5,h1), arm=floor(h2*3.)*2.0944+hy*1.9+t*1.5, thick=.30*h3*h3+.02;
  vec3 helix=vec3((1.02+.18*sin(hy*2.+t))*vec2(cos(arm),sin(arm)),hy).xzy+thick*normalize(vec3(h3,h4,h5)-.5);
  if(!dust) cloud=mix(cloud,helix,ease((t-1.25-h5*.7)/1.5));
  float ta=uGather+aMore.z*1.75+h4*.35, e=dust?0.:ease((t-ta)/1.2);
  float spin=smoothstep(1.,4.,t)*1.2;
  if(dust){ float r=length(cloud.xz); float keep=smoothstep(2.5,4.5,t); cloud.xz*=mix(1.,max(1.25,r)/max(r,.05),keep); spin=smoothstep(1.,4.,t)*1.1+max(0.,t-4.)*.10; }

  // 2. the heart and its beat
  vec3 H=aHeart, N=aNormal, F=aFlow;
  float mus=1.-aInfo.z, base=-aCenter.y; vec3 away=normalize(aCenter-CENTER+1e-4);
  float ven=mus*smoothstep(-.35,.05,base), atr=mus*(1.-smoothstep(-.35,.05,base));
  float closed=1.; float dNode=length(aCenter-NODE), wave=0., glow=0., pushV=0., pushA=0., pushT=0., shock=0., ring=0.;
  for(int i=0;i<7;i++){
    float x=t-uBeats[i]; if(x<-.3||x>1.6) continue;
    pushA+=squeeze(x+.13); pushV+=squeeze(x)+.28*squeeze(x-.27);
    pushT+=squeeze(x-.05-max(0.,H.y-.2)*.11);
    wave+=bump(dNode-(x+.10)*3.1,.13)*exp(-max(x,0.)*1.5)*step(-.1,x);
    glow+=x>0.?(1.-exp(-x*30.))*exp(-x*4.6):0.;
  }
  // flowers open when they arrive and swell when the light passes
  float open=smoothstep(.55,1.,ease((t-uGather-aMore.z*1.75-.5)/1.9)); wave*=.9; glow*=.6;
  if(aLook.y>0.){ closed=mix(.05,1.,open*open); vec3 l=H-aCenter; H=aCenter+l*mix(.25,1.,open)*(1.+.20*min(wave,1.)+.05*sin(t*1.7+aCenter.x*9.+aCenter.y*7.)*aLook.y); }
  H-=away*(ven*pushV*.062+atr*pushA*.050); H+=away*aInfo.z*pushT*.030;
  float up=ven*sat((base+.3)/1.1);
  H-=AXIS*up*pushV*.060;
  vec3 hp=H-CENTER; hp.xz=rot(hp.xz,up*pushV*.10);
  float im=ease((t-uImplode)/(uExplode-uImplode));
  hp*=1.-.34*im*im; hp+=im*.012*sin(vec3(97.,113.,89.)*t+6.3*vec3(h1,h2,h3));
  H=CENTER+hp;

  vec3 P=mix(cloud,H,e);
  float turn=(1.-e)*spin; P.xz=rot(P.xz,turn);
  vec3 Rn=normalize(vec3(sin(h1*6.3+t*(h2-.3)*1.3)*.7,cos(h3*6.3+t*.5)*.4,1.2)); // random tumbling
  vec3 Rf=normalize(cross(vec3(.35*sin(h5*6.3+t*.4),1.,.1),Rn));
  N=normalize(mix(Rn,N,e)); F=normalize(mix(Rf,F,e)+1e-4);

  // light shells that leave the heart on every beat
  float dC=length(P-CENTER);
  for(int i=0;i<7;i++){ float x=t-uBeats[i]; if(x>0.&&x<1.8){ float b=bump(dC-.7-x*2.9,.17)*exp(-x*1.5); shock+=b; P+=(1.-e)*normalize(P-CENTER)*b*.16; } }
  { float x=t-uThump; if(x>0.&&x<2.6){ float b=bump(dC-x*3.6,.42)*exp(-x*.55); shock+=b*1.5; P+=normalize(P-CENTER)*b*.2; } }

  // 3. explosion
  float x=t-uExplode, boom=0., g=0., jet=0.;
  if(x>0.){
    vec3 dir=normalize(hp*1.5+(dust?vec3(0):aNormal*.5)+(vec3(h1,h2,h3)-.5)*1.1);
    vec3 jd=dir*5.; jet=sin(jd.x+2.*sin(jd.y*1.3))*sin(jd.y+2.*sin(jd.z*1.1))*sin(jd.z+2.*sin(jd.x*1.2)); jet=sat(.5+1.1*jet);
    float sp=dust?1.2:mix(2.6,15.,jet*jet*jet)*(.30+.70*h4), q=(1.-exp(-2.6*x))/2.6;
    P+=dir*sp*q+.25*x*vec3(sin(P.y*3.+h1*6.),cos(P.x*3.+h2*6.),sin(P.x*2.+h3*6.));
    boom=.10*exp(-x*3.);
    float r=sat(x*3.); N=normalize(mix(N,Rn,r)); F=normalize(mix(F,Rf,r)+1e-4);
    shock+=bump(length(P-CENTER)-x*6.5,.5)*exp(-x*1.6)*1.5;
  }
  // 4. the name, standing on a round floor of text
  float lit=0.; bool mini=aRole>2.5;
  if(aRole>.5){
    float ts=uName+(aRole<1.5?sat(aTarget.x*.5+.5)*.55:mini?.75+aMore.z*.35:.1+length(aTarget.xz)*.16)+h5*.22;
    g=ease((t-ts)/1.0);
    vec3 T=aTarget, Tn=vec3(0,0,1), Tf=vec3(1,0,0);
    if(mini){
      float s=0.; wave=glow=0.; im=0.;
      for(int i=0;i<6;i++){ float y=t-uNameBeats[i]; if(y<-.1) continue; s+=squeeze(y); wave+=bump(dNode-(y+.1)*3.1,.15)*exp(-max(y,0.)*1.5); glow+=y>0.?exp(-y*4.6)*(1.-exp(-y*30.)):0.; }
      float a=.45*sin(.55*(t-13.9)); T=(aHeart-CENTER)*.56*(1.-.07*s*(1.-aInfo.z)); T.xz=rot(T.xz,-a); T+=vec3(0.,uNameY+1.10,0.);
      Tn=aNormal; Tn.xz=rot(Tn.xz,-a); Tf=aFlow; Tf.xz=rot(Tf.xz,-a);
    } else if(aRole>1.5){ float a=.05*(t-13.)/max(.35,length(T.xz)); T.xz=rot(T.xz,a*1.6); Tn=vec3(0,1,0); Tf=normalize(vec3(-T.z,0,T.x)); }
    if(!mini) for(int i=0;i<6;i++){ float y=t-uNameBeats[i]; if(y<0.) continue;
      if(aRole>1.5){ float w=bump(length(T.xz)-y*2.3,.15)*exp(-y*1.25); T.y+=w*.12; lit+=w*1.3; }
      else { float s=squeeze(y); T=vec3(0,uNameY,0)+(T-vec3(0,uNameY,0))*(1.+.045*s); T.z+=.05*s; lit+=1.1*bump(aTarget.x+1.1-y*3.6,.16)+.45*s; } }
    P=mix(P,T,g); P.xz=rot(P.xz,sin(3.14159*g)*.7*(1.-g));
    N=normalize(mix(N,Tn,g)+1e-4); F=normalize(mix(F,Tf,g)+1e-4);
  }
  // 5. the quote   6. the portrait made of tiny digits
  float q=0., f=0., leave=1., heartbeat=0.;
  for(int i=2;i<6;i++){ float y=t-uNameBeats[i]; if(y>0.) heartbeat+=exp(-y*3.2)*(1.-exp(-y*24.)); }
  if(aQuote.z>.5){ q=ease((t-uQuote-(aQuote.x*.5+.5)*.55-(.9-aQuote.y)*.45-h5*.25)/1.1);
    P=mix(P,vec3(aQuote.xy,0.),q)+sin(3.14159*q)*vec3(.25*(h1-.5),.35*(h2-.3),.9*(h3-.3)); }
  else if(aRole>.5&&!mini) { float l=smoothstep(uQuote,uQuote+1.3,t+h1*.3); leave=1.-l; P.y-=l*.25; }
  if(aPhoto.w>=0.){ f=ease((t-uPortrait-length(aPhoto.xy-vec2(0.,.3))*.45-h2*.55)/1.5); leave=mix(leave,1.,f);
    vec3 T=aPhoto.xyz; T.z+=.05*heartbeat*aPhoto.w; P=mix(P,T,f)+sin(3.14159*f)*vec3(.5*(h3-.5),.5*(h4-.5),1.1*(h1-.35)); P.xz=rot(P.xz,sin(3.14159*f)*1.1*(1.-f)); }
  else leave*=1.-smoothstep(uPortrait,uPortrait+1.2,t+h1*.4);
  if(dust) leave=1.-.8*smoothstep(uPortrait,uPortrait+2.,t);
  float flat_=max(q,f); N=normalize(mix(N,vec3(0,0,1),flat_)+1e-4); F=normalize(mix(F,vec3(1,0,0),flat_)+1e-4);
  F=normalize(F-N*dot(F,N)); vec3 Y=cross(N,F);

  // ---------- light ----------
  float solid=e*(1.-sat(x*14.))+(aRole>.5?g*g:0.); solid*=(1.-q)*(1.-f)*step(.99,leave);
  vec3 V=normalize(cameraPosition-P); float facing=dot(N,V); if(aLook.y>0.&&facing<0.){ N=-N; facing=-facing; }
  vec3 Lk=normalize(vec3(-.55,.62,.66)), Lr=normalize(vec3(.85,.25,-.45));
  float ao=mix(1.,aMore.y*aMore.y,mini?max(e*(1.-sat(x*5.)),g):e*(1.-g));
  float dif=pow(sat(dot(N,Lk)*.6+.4),2.2), spec=pow(sat(dot(N,normalize(Lk+V))),26.);
  float rim=pow(1.-sat(facing),2.6)*sat(dot(N,Lr)*.75+.45);
  float fl=fract(sin(dot(aCenter,vec3(91.7,37.3,53.1)))*4375.5), k=aInfo.y, pt=aLook.y; // one colour per flower
  vec3 alb=mix(vec3(.72,.012,.035),vec3(1.05,.035,.040),fl); if(fl>.86) alb=vec3(1.1,.10,.20);
  if(k>.5) alb=mix(alb,vec3(.95,.09,.13),aInfo.z); if(k>1.5) alb=mix(vec3(.36,.05,.62),vec3(.62,.10,.72),fl);
  if(k>2.5) alb=mix(vec3(.60,.01,.08),vec3(1.45,.34,.40),pow(pt,3.)); if(k>3.5) alb=vec3(1.1,.52,.12);
  if(pt>0.&&k<2.5) alb*=mix(.03,1.15,pow(pt,1.7)+.25*smoothstep(.8,1.,pt)); else if(k<.5) alb*=.35;
  vec3 hot=k>1.5&&k<2.5?vec3(1.1,.45,1.6):k>2.5?vec3(1.5,.65,.55):vec3(1.7,.42,.20); if(pt>0.) hot*=.04+.55*pt*pt*pt;
  if(x>0.&&!mini) wave=glow=0.;
  vec3 c=alb*(dif*1.25+.05)*ao+spec*ao*vec3(1.,.62,.5)*.55*(pt>0.?.18:1.)+rim*ao*vec3(.55,.20,.95)*(pt>0.?.22*pt:.7);
  c=mix(c,vec3(1.35,.66,.17)*(.30+.75*dif)*(.5+.5*ao),aInfo.w*.9);
  c+=hot*(wave*(1.1+2.4*aInfo.w)*(.35+.65*ao)+glow*.10*ao)+vec3(1.3,.17,.03)*im*im*1.3*(1.-g);
  if(facing<0.) c=vec3(.85,.10,.05)*(.10+.5*glow+im);
  float pick=hash(9.);
  vec3 fly=pick<.62?vec3(1.,.045,.05):pick<.84?vec3(1.1,.36,.06):vec3(.05,.36,1.1);
  fly*=(.12+.62*pow(hash(11.),2.))*mix(.42,1.,smoothstep(1.4,3.4,t)*(1.-.5*bump(t-2.7,1.))*(x>0.?mix(.95,.42,sat(x*2.)):1.)); fly*=1.+shock*5.; fly+=vec3(1.5,.7,.3)*shock*.5;
  fly+=bump(e-.75,.22)*step(.001,e)*vec3(1.2,.5,.2)*.55*(1.-sat(x*12.));
  if(x>0.) fly*=mix(1.,(hash(13.)<.3?1.3:.10)*mix(.35,3.2,jet*jet),sat(x*9.));
  c*=mix(closed,1.,g); // closed buds are dark, they light up while they open
  if(!dust) fly*=hash(31.)<.33?.85:x>0.?.22:.07; // only some letters shine while they fly
  c=mix(fly,c,max(smoothstep(.75,1.,e)*(1.-sat(x*5.)),mini?smoothstep(.7,1.,g):0.));
  c+=boom*vec3(2.2,.75,.25)*(dust?.3:1.);
  if(aRole>.5&&!mini){ vec3 nc=aRole<1.5?mix(vec3(.95,.07,.05),vec3(1.15,.50,.16),sat((aTarget.y-uNameY+.17)/.34))*(aTarget.z>.055?.80:.045)
      :mix(vec3(.55,.05,.07),vec3(.04,.22,.50),smoothstep(.5,2.2,length(aTarget.xz)))*.62*smoothstep(3.1,1.0,length(aTarget.xz));
    nc+=lit*(aRole<1.5?vec3(.9,.55,.3):vec3(1.5,.55,.2)); c=mix(c,nc,g); }
  else if(mini) c*=mix(1.,1.15,g*(1.-f)); else if(x>0.) c*=mix(1.,.6,sat(x-.8));

  if(q>0.) c=mix(c,(aQuote.z>1.5?vec3(1.25,.20,.24):vec3(1.05,.66,.58))*(.75+.5*hash(21.))*(1.+.35*heartbeat),q);
  if(f>0.) c=mix(c,mix(vec3(.95,.34,.30),vec3(1.05,.80,.68),aPhoto.w)*pow(aPhoto.w,1.5)*(.62+.34*hash(22.))*mix(.35,1.,smoothstep(.7,1.,f))*(1.+.30*heartbeat),f);
  c*=leave;
  // ---------- size and focus ----------
  float s=mix(mix(.020,mix(.17,.040,smoothstep(1.2,3.,t)),h5*h5*h5),.0143*aLook.x,e);
  if(dust) s=mix(.018,mix(.15,.046,smoothstep(1.2,3.,t)),h5*h5*h5);
  s=mix(s,mix(.016,.030,h1),sat(x*2.)); if(aRole>.5) s=mix(s,aRole<1.5?.0142:mini?.0118*aLook.x:.030,g);
  s=mix(s,.0098,q); s=mix(s,uPixel*1.42,f);
  if(!dust) s*=mix(1.,step(hash(7.),aMore.x*1.4),e*(1.-sat(x*9.)));
  float show=smoothstep(-.7,.6,t+h1*.5)*(dust||h4<.3?1.:smoothstep(1.2,2.8,t+h3)); c*=show;
  float z=-(viewMatrix*vec4(P,1.)).z;
  float blur=uAperture*mix(.45,1.,smoothstep(1.5,3.,t))*abs(z-uFocus)/uFocus*z*.1/s*.5; // in letter heights
  c*=smoothstep(.5,1.6,z);
  if(uTile<.5&&max(c.r,max(c.g,c.b))<.0035*(1.+3.*blur*blur)) s=0.; // too faint to see: skip it
  vBlur=blur; vChar=f>.5?16.+floor(hash(23.)*9.99):aInfo.x; vColor=c*(pt>0.&&!dust?mix(1.,1.25,sat(solid)):1.); vQ=position.xy*2.;
  if(uTile>.5){
    vSize=1.; float on=smoothstep(.85,1.,solid); 
    vec2 half_=mini&&g>.5?vec2(.0068,.0086)*aLook.x:aRole>1.5&&g>.5?vec2(0.):aRole>.5&&g>.5?vec2(.0066,.0084):vec2(.0076,.0099)*aLook.x;
    half_*=mix(1.,step(.01,s),1.); P+=F*position.x*2.*half_.x*on+Y*position.y*2.*half_.y*on;
    vColor=facing<0.?c*.05:c*(pt>0.?.25:.13); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    if(on<.02||s<.001||k>3.5) gl_Position=vec4(2.,2.,2.,1.);
  } else {
    vSize=1.3+2.*min(blur,6.); P+=N*.003;
    vec3 off=(F*position.x+Y*position.y);
    // far from focus the shape is just light, so turn it to the camera
    vec3 cr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    off=mix(off,cr*position.x+cu*position.y,smoothstep(.15,.6,blur)*(1.-solid));
    P+=off*s*vSize;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); gl_Position.z-=.00010*gl_Position.w;
    if(s<.001) gl_Position=vec4(2.,2.,2.,1.);
  }
}`;

export const letterFragment = /* glsl */`
precision highp float; precision highp sampler2DArray;
in vec2 vQ; in vec3 vColor; flat in float vChar, vBlur, vSize;
uniform sampler2DArray uAtlas; uniform vec4 uLevels; out vec4 o;
float glyph(float level,float r){ // one blur level of the letter
  vec2 q=vQ*vSize/(1.3+2.*r); vec2 c=vec2(mod(vChar,10.),floor(vChar/10.));
  vec2 uv=(c+.5+.5*clamp(q,-1.,1.)*vec2(1.,-1.))/10.;
  float v=texture(uAtlas,vec3(uv,level)).r; return max(abs(q.x),abs(q.y))>.98?0.:v;
}
void main(){
  float b=vBlur, a; vec4 L=uLevels;
  if(b<L.x) a=mix(glyph(0.,0.),glyph(1.,L.x),b/L.x);
  else if(b<L.y) a=mix(glyph(1.,L.x),glyph(2.,L.y),(b-L.x)/(L.y-L.x));
  else if(b<L.z) a=mix(glyph(2.,L.y),glyph(3.,L.z),(b-L.y)/(L.z-L.y));
  else { float m=min(1.,(b-L.z)/(L.w-L.z)); a=mix(glyph(3.,L.z),glyph(4.,max(L.w,min(b,6.))),m); if(b>L.w){ float k=L.w/b; a*=k*k; } }
  o=vec4(vColor*a*1.5,1.);
}`;

export const tileFragment = /* glsl */`
precision highp float; in vec3 vColor; out vec4 o; void main(){ o=vec4(vColor,1.); }`;
