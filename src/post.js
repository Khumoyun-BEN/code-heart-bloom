// Finishing: glow (bloom), background, colour, film grain.
import * as THREE from 'three';
const vs = /* glsl */`precision highp float; in vec3 position; out vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const head = /* glsl */`precision highp float; in vec2 u; out vec4 o; uniform sampler2D a,b; uniform vec2 px; uniform float k;\n`;
const down = head + /* glsl */`void main(){ vec3 c=texture(a,u).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i%2,i/2)*2.-1.; c+=texture(a,u+d*px).rgb*2.; } c/=12.; o=vec4(min(c,vec3(k)),1.); }`;
const up = head + /* glsl */`void main(){ vec3 c=vec3(0); for(int x=-1;x<2;x++)for(int y=-1;y<2;y++) c+=texture(a,u+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.*k+texture(b,u).rgb,1.); }`;
const mean = head + /* glsl */`void main(){ o=vec4(texture(a,u).rgb*k,1.); }`;
const final = head + /* glsl */`
uniform float uTime,uGlow,uFlash,uFade; uniform vec2 uC; uniform sampler2D uPanel; uniform float uPanelH;
float n(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031+uTime*.37); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 v=u-.5, d=v*dot(v,v)*.010*(1.+uFlash*3.); vec2 asp=vec2(.5625,1.);
  vec3 c=vec3(texture(a,u-d).r,texture(a,u).g,texture(a,u+d).b);
  vec3 g=vec3(texture(b,u-d).r,texture(b,u).g,texture(b,u+d).b);
  c+=g*.115;
  float r=length((u-uC)*asp);
  c+=mix(vec3(.0012,.0012,.0045),vec3(.010,.0016,.006),exp(-r*r*9.))*1.2;
  c+=vec3(.50,.05,.035)*uGlow*exp(-r*r*16.)*.10;
  c+=vec3(1.9,.62,.22)*uFlash*(exp(-r*r*26.)*1.6+exp(-r*3.2)*.5);
  c+=vec3(.9,.35,.18)*uFlash*exp(-abs(u.y-uC.y)*90.)*exp(-abs(u.x-uC.x)*1.2)*.7;
  c*=1.-.55*smoothstep(.30,.80,length(v*vec2(.78,1.)));
  float m=max(c.r,max(c.g,c.b)); c=mix(c,vec3(m),smoothstep(1.2,7.,m)*.62); // very bright turns white
  c=1.-exp(-c*1.25); c=pow(c,vec3(1./2.15));
  c=mix(c,c*c*(3.-2.*c),.35);
  if(u.y<uPanelH){ vec4 p=texture(uPanel,vec2(u.x,u.y/uPanelH)); c=c*(1.-p.a)+p.rgb; } // the code panel
  c+=(n(gl_FragCoord.xy)-.5)*.022; o=vec4(c*uFade,1.);
}`;
export class Post {
  constructor(renderer, w, h, samples = 4) {
    this.r = renderer; const rt = (x, y, o = {}) => new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.scene = rt(w, h, { depthBuffer: true, samples }); this.sum = rt(w, h); this.chain = [];
    for (let i = 1; i < 8; i++) this.chain.push([rt(w >> i, h >> i), rt(w >> i, h >> i)]);
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
    this.tri.frustumCulled = false; this.cam = new THREE.Camera();
    const mat = (f, extra = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 }, ...extra } });
    this.down = mat(down); this.up = mat(up); this.mean = mat(mean); this.mean.blending = THREE.AdditiveBlending;
    this.final = mat(final, { uTime: { value: 0 }, uGlow: { value: 0 }, uFlash: { value: 0 }, uFade: { value: 1 }, uPanel: { value: null }, uPanelH: { value: 0 }, uC: { value: new THREE.Vector2(.5, .5) } });
  }
  pass(m, a, b, target, k = 1, clear = true) {
    m.uniforms.a.value = a.texture; m.uniforms.b.value = b?.texture ?? null; m.uniforms.px.value.set(1 / a.width, 1 / a.height); m.uniforms.k.value = k;
    this.tri.material = m; this.r.setRenderTarget(target); this.r.autoClear = clear; this.r.render(this.tri, this.cam);
  }
  accumulate(i, n) { this.pass(this.mean, this.scene, null, this.sum, 1 / n, i === 0); } // motion blur
  finish() {
    let src = this.sum; this.chain.forEach(([d], i) => { this.pass(this.down, src, null, d, i ? 1e4 : 9); src = d; });
    for (let i = this.chain.length - 2; i >= 0; i--) { this.pass(this.up, src, this.chain[i][0], this.chain[i][1], .92); src = this.chain[i][1]; }
    this.pass(this.final, this.sum, src, null);
  }
}
