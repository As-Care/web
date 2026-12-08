'use strict';

const music = document.querySelector('#music');
const sound = document.querySelector('#sound');
music.volume = 0.32;
function syncSound() {
  const label = music.paused ? '播放音乐' : '暂停音乐';
  sound.setAttribute('aria-pressed', String(!music.paused));
  sound.setAttribute('aria-label', label);
  sound.title = label + ' · 糖梅仙子之舞 · Kevin MacLeod';
}
music.addEventListener('play', syncSound);
music.addEventListener('pause', syncSound);
sound.addEventListener('click', async () => {
  if (!music.paused) { music.pause(); return; }
  try { await music.play(); }
  catch { syncSound(); sound.title = '音乐暂时无法播放，点击重试'; }
});

const canvas = document.querySelector('#winter');
const replay = document.querySelector('#replay');
const film = document.querySelector('#film');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const portraitScreen = matchMedia('(max-aspect-ratio: 1/1)');
let usingFilm = false;
let replayScene = () => {};
let explicitFilmPlayback = false;
let updateLens = () => {};
let turnCamera = () => {};
const sceneSurface = document.querySelector('main');
const viewport = createWinterView(sceneSurface, state => updateLens(state), (dx,dy) => {
  if (usingFilm) return false;
  turnCamera(dx,dy);
  return true;
});

function playFilm(startAt = 0, explicit = false) {
  usingFilm = true;
  explicitFilmPlayback = explicit;
  document.documentElement.classList.add('still');
  if (reducedMotion.matches && !explicit) {
    film.pause();
    film.hidden = true;
    return;
  }
  const url = './assets/overture-' + (portraitScreen.matches ? 'portrait' : 'landscape') + '.mp4';
  if (film.getAttribute('src') !== url) film.src = url;
  film.hidden = false;
  film.currentTime = startAt;
  film.play().catch(() => { if (film.paused) film.hidden = true; });
}
function leaveFilm() {
  usingFilm = false;
  film.pause();
  film.hidden = true;
  document.documentElement.classList.remove('still');
}
film.addEventListener('playing', () => { if (usingFilm) film.hidden = false; });
film.addEventListener('ended', () => {
  if (usingFilm && !reducedMotion.matches) playFilm(14.55);
});
portraitScreen.addEventListener('change', () => {
  if (usingFilm) playFilm(film.currentTime, explicitFilmPlayback);
});
reducedMotion.addEventListener('change', () => { if (usingFilm) playFilm(); });
replay.addEventListener('click', () => {
  viewport.restore();
  if (!music.paused) music.currentTime = 0;
  if (usingFilm) playFilm(0, true);
  else replayScene();
});
try { winterNight(); }
catch (error) { playFilm(); console.warn('Using the recorded winter scene.', error); }

function winterNight() {
  const T = THREE;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 120);
  const set = new T.Group();
  const tree = new T.Group();
  scene.add(set); set.add(tree);
  const tau = Math.PI * 2;
  const vec = (x,y,z) => new T.Vector3(x,y,z);
  const mix = T.MathUtils.lerp;
  const smooth = T.MathUtils.smoothstep;
  let seed = 274825;
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const range = (a,b) => mix(a,b,random());
  const point = (angle,radius,y) => vec(Math.cos(angle)*radius,y,Math.sin(angle)*radius);
  const top = 5.48;
  const radiusAt = t => 2.03 * Math.pow(Math.max(0,1-t), 0.83);
  const time = { value: 0 };
  // The materialisation front descends from the crown after the comet lands.
  const formationFloor = { value: 7 };
  const breath = { value: 0.6 };
  const bloom = createWinterBloom(renderer);
  const presents = createChristmasGifts();
  tree.add(presents);
  const pixelScale = { value: 600 };
  const motion = reducedMotion;
  let replayRequested=false;
  const reflection = new T.WebGLRenderTarget(1, 1, { depthBuffer: true, generateMipmaps: false });
  const skyMaterial = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { time, aspect: {value:1}, pan:{value:0}, lens:{value:new T.Vector3(.5,.5,1)} },
    vertexShader: 'varying vec2 screenUV; void main(){screenUV=uv; gl_Position=vec4(position.xy,0.99999,1.);}',
    fragmentShader: `
      varying vec2 screenUV; uniform vec3 lens; uniform float time,aspect,pan;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
      void main(){
        vec2 v=lens.xy+(screenUV-.5)/lens.z;
        vec2 p=vec2((v.x-.5)*aspect+pan,v.y);
        vec3 c=mix(vec3(.085,.137,.226),vec3(.012,.027,.065),smoothstep(.32,1.,p.y));
        float t=time*.038;
        for(int i=0;i<2;i++){
          float k=float(i), x=p.x*(1.+.24*k)+.13*k;
          float bend=.62+.16*k+.087*sin(x*3.4+t+.8*k)+.046*sin(7.*x-t*.45+1.5*k);
          float d=p.y-bend;
          float curtain=exp(-abs(d)*mix(67.,7.2,step(0.,d)));
          float fold=.20+.47*noise(vec2(x*8.+t,.4+k))+.30*noise(vec2(x*33.+d*2.,k+4.));
          float ray=.58+.26*noise(vec2(x*112.+d*6.,t*.32+k))+.16*noise(vec2(x*248.+d*7.,6.+k));
          float veil=.5+.5*sin(x*3.2+2.4*k+.9);
          c+=mix(vec3(.025,.51,.37),vec3(.04,.32,.40),k)*curtain*fold*ray*(.42+.89*veil);
        }
        vec2 grid=vec2(p.x,v.y)*260.; vec2 cell=floor(grid);
        c+=vec3(.022,.031,.048)*exp(-length(vec2(p.x*.9,(p.y-.5)*3.)));
        float star=hash(cell); vec2 center=vec2(hash(cell+2.),hash(cell+9.))*.6+.2;
        float speck=exp(-length(fract(grid)-center)*8.)*smoothstep(.984,.998,star)*smoothstep(.28,.67,v.y);
        c+=vec3(.62,.77,.86)*speck;
        c+=(hash(gl_FragCoord.xy)-.5)*.008;
        gl_FragColor=vec4(pow(max(c,0.),vec3(2.18)),1.);
      }`
  });
  const sky = new T.Mesh(new T.PlaneGeometry(2,2),skyMaterial);
  sky.frustumCulled=false; sky.renderOrder=-100; scene.add(sky);

  // Dark spruce silhouettes recede in three layers around the lake.
  for(let layer=0; layer<3; layer++){
    const positions=[], colors=[];
    const distance=32-layer*6;
    const baseColor=new T.Color(['#1c3748','#132c38','#0a202c'][layer]);
    function triangle(a,b,c,color){ for(const p of [a,b,c]){positions.push(...p); colors.push(color.r,color.g,color.b);} }
    for(let i=0;i<270;i++){
      const angle=(i+random()*.7)*tau/270, radius=distance+range(-1,1);
      const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
      const h=range(0.85,2.55)*(1.1-layer*.11)+.7*(1+Math.sin(angle*8));
      const w=h*range(.14,.24), sideX=-Math.sin(angle), sideZ=Math.cos(angle);
      const color=baseColor.clone().multiplyScalar(range(.72,1.13));
      function onSide(offset,y){return [x+sideX*offset,y,z+sideZ*offset];}
      const lean=range(-.09,.09)*h;
      for(let j=0;j<5;j++){
        const f=j/5, level=h*(f*.88+.04), width=w*(1-f*.87);
        const crown=onSide(lean*f,h*(.36+.77*f));
        const left=onSide(lean*f-width*range(.84,1.13),level+range(-.03,.06));
        const right=onSide(lean*f+width*range(.87,1.14),level+range(-.03,.06));
        triangle(left,crown,right,color);
        triangle(onSide(lean*f,level+.11*h),left,onSide(lean*f-width*.77,level-.035*h),color);
        triangle(onSide(lean*f,level+.1*h),right,onSide(lean*f+width*.75,level-.032*h),color);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3)); geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    set.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  }

  // Distant ridgelines sit behind the forest, softening the shoreline.
  for(let layer=0;layer<2;layer++){
    const verts=[],tints=[], distance=46+layer*13;
    const hillColor=new T.Color(layer===0?'#152735':'#192d3a');
    function ridge(a){
      const h=2.8+layer*1.9+Math.sin(a*5+.75+layer)*1.12+Math.cos(a*12.0+layer)*.48+Math.sin(a*37)*.15;
      return point(a,distance,h);
    }
    for(let i=0;i<320;i++){
      const a=tau*i/320,b=tau*(i+1)/320, l=ridge(a),r=ridge(b);
      for(const v of [point(a,distance,-.12),l,r,point(a,distance,-.12),r,point(b,distance,-.12)]){
        verts.push(...v.toArray()); const shade=v.y>0?1:.67;
        tints.push(hillColor.r*shade,hillColor.g*shade,hillColor.b*shade);
      }
    }
    const g=geoFrom(verts);g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    set.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  }

  const groundMaterial = new T.ShaderMaterial({
    uniforms:{ time, reflection:{value:reflection.texture}, resolution:{value:new T.Vector2()} },
    vertexShader:`varying vec3 w; void main(){vec4 world=modelMatrix*vec4(position,1.);w=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader:`varying vec3 w; uniform float time; uniform sampler2D reflection; uniform vec2 resolution;
    float hash(vec2 p){return fract(sin(dot(p,vec2(29.71,79.31)))*45738.41);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){
      vec2 uv=gl_FragCoord.xy/resolution;
      float n=noise(w.xz*vec2(1.03,5.2)+vec2(time*.07,0.)), m=noise(w.xz*vec2(.33,2.1));
      n=.63*n+.37*noise(w.xz*vec2(3.7,12.)+time*.02);
      float farAway=smoothstep(6.,35.,length(w.xz));
      vec2 warp=vec2((n-.5)*.010,(m-.5)*.004)*(1.-farAway);
      vec3 image=pow(max(texture2D(reflection,clamp(uv+warp,.001,.999)).rgb,0.),vec3(.455));
      vec3 lake=mix(vec3(.019,.055,.081),vec3(.064,.11,.143),farAway);
      lake+=vec3(.028,.093,.09)*smoothstep(.43,.9,m)*(.16+.57*n);
      lake+=vec3(.045,.085,.105)*pow(n,9.)*(1.-farAway);
      lake+=image*(.29+.19*n)*(1.-.85*farAway);
      float contact=exp(-dot(w.xz,w.xz)*.34); lake*=1.-contact*.32;
      gl_FragColor=vec4(pow(max(lake,0.),vec3(2.18)),1.);
    }`
  });
  const ice = new T.Mesh(new T.PlaneGeometry(202,202),groundMaterial);
  ice.rotation.x=-Math.PI/2; scene.add(ice);

  // A small studio environment gives the metal baubles and the faceted star real highlights.
  const env=document.createElement('canvas'); env.width=256; env.height=128;
  const brush=env.getContext('2d'), gradient=brush.createLinearGradient(0,0,0,128);
  for(const [p,c] of [[0,'#bdcfcc'],[.35,'#476878'],[.52,'#112638'],[.56,'#849b9d'],[.67,'#24343b'],[1,'#071117']]) gradient.addColorStop(p,c);
  brush.fillStyle=gradient; brush.fillRect(0,0,256,128);
  for(const [x,y,w,h,c] of [[34,28,16,41,'#fff4cc'],[151,42,37,11,'#e3f5ff'],[206,25,8,47,'#fce2b0']]){
    brush.fillStyle=c; brush.fillRect(x,y,w,h);
  }
  const environment=new T.CanvasTexture(env);
  environment.mapping=T.EquirectangularReflectionMapping; environment.colorSpace=T.SRGBColorSpace;
  scene.environment=environment;
  const key=new T.DirectionalLight(0xffebce,2.15); key.position.set(-4,8,6); scene.add(key);
  const rim=new T.DirectionalLight(0xa1e1e4,2.0); rim.position.set(3,5,-4); scene.add(rim);
  scene.add(new T.HemisphereLight(0xdaf0ff,0x385657,1.5));

  // Each whorl has arching boughs, paired branchlets, and short tapered needles.
  const blades=[], tones=[], wood=[], frostTips=[];
  const pineTones=['#0c242b','#213e43','#3a5559','#537073','#789292','#a3b8b6','#e5ede2'].map(s=>new T.Color(s));
  const sampleColor=new T.Color();
  function blade(a,b,c,tone,light){
    blades.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    sampleColor.copy(pineTones[tone]).multiplyScalar(light);
    for(const shade of [.67,.85,1.16]) tones.push(sampleColor.r*shade,sampleColor.g*shade,sampleColor.b*shade);
  }
  function twig(a,b){wood.push(a.x,a.y,a.z,b.x,b.y,b.z);}
  for(let tier=0;tier<16;tier++){
    const t=tier/16, level=.83+4.64*t;
    const branches=Math.round(23-12*t), offset=tier*2.39996;
    for(let b=0;b<branches;b++){
      const angle=offset+(b+range(-.18,.18))*tau/branches;
      const reach=radiusAt(t)*range(.87,1.09), bend=range(-.15,.15), uplift=range(.03,.17);
      function branchPoint(f){
        return point(angle+bend*f*f,reach*f,level+.16-.28*Math.sin(f*2.8)*(1-.55*t)+uplift*f*f);
      }
      const outward=point(angle,1,0), side=point(angle+Math.PI/2,1,0);
      const steps=Math.round(9+reach*3);
      for(let j=1;j<=steps;j++){
        const f=j/steps, base=branchPoint(f);
        twig(branchPoint((j-1)/steps),base);
        for(const flip of [-1,1]){
          const span=(.31+.16*reach)*(1-.69*f)*range(.74,1.2)*(1-.5*t);
          const tip=base.clone().addScaledVector(outward,span*.77).addScaledVector(side,span*flip);
          tip.y+=span*range(.10,.62);
          twig(base,tip);
          // Lighting follows the bough, so the trunk stays in shade and the outer sprays catch frost.
          const sunlight=(.8+.2*Math.cos(angle-2.0))*(.40+.67*f);
          if(f>.76 && (b+j+tier)%3!==0 && flip===1){
            frostTips.push([tip.clone(),(j+b)%4?0xe3f3ff:0xffedce,.045+.085*f]);
          }
          const tone=Math.min(6,Math.floor(range(.5,3.8)+f*1.55+(j%5===0?.75:0)));
          const mid=base.clone().lerp(tip,.54);
          mid.y+=.018;
          const width=(.035+.037*(1-f))*(1-.32*t);
          const left=mid.clone().addScaledVector(outward,width),right=mid.clone().addScaledVector(outward,-width*.75);
          blade(base,left,tip,Math.max(0,tone-2),sunlight*.75);
          blade(base,right,tip,Math.max(0,tone-1),sunlight*.70);
          for(let k=0;k<5;k++){
            const q=k/5, stem=base.clone().lerp(tip,q);
            for(const fork of [-1,1]){
              const length=(.07+span*.35)*(1-.55*q)*range(.77,1.2);
              const end=stem.clone().addScaledVector(outward,length*(fork>0?1:.22)).addScaledVector(side,flip*length*(fork>0?.24:1));
              end.y+=length*range(.14,.88);
              const root=stem.clone().addScaledVector(side,(.014+.017*(1-q))*fork);
              blade(stem,root,end,tone,range(.78,1.23)*sunlight);
            }
          }
        }
      }
    }
  }
  function geoFrom(list){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(list,3));return g;}
  const pineGeo=geoFrom(blades);
  pineGeo.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  function revealMaterial(material){
    material.onBeforeCompile=shader=>{
      shader.uniforms.formationFloor=formationFloor;
      shader.uniforms.breath=breath;
      shader.vertexShader='varying vec3 bough;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bough=position;');
      shader.fragmentShader='uniform float formationFloor,breath; varying vec3 bough;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float gap=bough.y-formationFloor+.09*sin(bough.x*8.+bough.z*5.);
        if(gap<0.)discard;
        float edge=exp(-gap*8.);
        float tipFrost=smoothstep(.64,1.16,length(bough.xz)/max(.12,2.03*pow(clamp(1.-(bough.y-.76)/4.88,0.,1.),.83)));
        diffuseColor.rgb*=.90+.47*breath;
        diffuseColor.rgb+=vec3(.38,.49,.52)*tipFrost*(.29+.43*breath)+vec3(.55,.72,.82)*edge;
      `);
    };
    return material;
  }
  tree.add(new T.Mesh(pineGeo,revealMaterial(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))));
  tree.add(new T.LineSegments(geoFrom(wood),revealMaterial(new T.LineBasicMaterial({color:0x263f35}))));
  const trunk=new T.Mesh(new T.CylinderGeometry(.035,.14,4.7,9),new T.MeshStandardMaterial({color:0x3f3228,roughness:1}));
  trunk.position.y=2.5; tree.add(trunk);

  // A gold thread sits just outside the needles. The second, finer orbit hangs in the air.
  const orbit=new T.Group();tree.add(orbit);
  function spiral(t,outer=false) {
    const a=(outer ? 2.65 : 6.05)*tau*t+.42;
    const radius=radiusAt(t)*(outer?1.26:1.055)+(outer?.47:.10)*(1-t)+(outer?.11*Math.sin(t*Math.PI):0)+.028*Math.sin(a*3);
    return point(a,radius,.64+t*(top-.64)+.045*Math.sin(2*a)*(1-t));
  }
  function filament(outer,color,alpha){
    const count=outer?540:1100, points=[];
    for(let i=0;i<=count;i++) points.push(spiral(i/count,outer));
    const geometry=new T.BufferGeometry().setFromPoints(points);
    const line=new T.Line(geometry,new T.LineBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false}));
    (outer?orbit:tree).add(line);
    return geometry;
  }
  const mainThread=filament(false,0xffdc9d,.74);
  const outerThread=filament(true,0xf3dfb8,.75);

  // One GPU point per lamp, including its halo, so nearby lights never change the whole exposure.
  function makeLights(samples){
    const positions=[], colors=[], sizes=[], phases=[];
    for(const [p,col,size] of samples){
      positions.push(p.x,p.y,p.z);
      colors.push(...new T.Color(col).convertLinearToSRGB().toArray());
      sizes.push(size); phases.push(random()*tau);
    }
    const g=geoFrom(positions);
    g.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('size',new T.Float32BufferAttribute(sizes,1));
    g.setAttribute('phase',new T.Float32BufferAttribute(phases,1));
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{time,formationFloor,breath,pixelScale},
      vertexShader:`attribute vec3 tint; attribute float size,phase; uniform float time,formationFloor,breath,pixelScale;
        varying vec3 color; varying float intensity,facet;
        void main(){
          color=tint;facet=phase;
          float visible=smoothstep(-.035,.19,position.y-formationFloor);
          float rise=exp(-max(0.,position.y-formationFloor)*6.);
          float wave=.5+.5*cos(position.y*1.18-time*.98);
          float tide=.14+.86*breath;
          intensity=visible*(.68+1.46*tide+.43*wave+rise*1.2)*(.83+.17*sin(time*1.55+phase));
          vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(size*(.99+.24*tide)*pixelScale/-mv.z,1.55,98.);
        }`,
      fragmentShader:`varying vec3 color; varying float intensity,facet;
        void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p); if(r>1.||intensity<.005)discard;
          float halo=.12*exp(-3.8*r)+.42*exp(-22.*r);
          float cross=(exp(-abs(p.x)*65.-abs(p.y)*5.)+exp(-abs(p.y)*65.-abs(p.x)*5.))*smoothstep(5.62,6.28,facet);
          vec3 light=color*halo+mix(color,vec3(1.),.52)*(1.45*exp(-99.*r)+.53*cross);
          gl_FragColor=vec4(light*intensity,1.);
        }`
    });
    return new T.Points(g,material);
  }
  const lamps=frostTips;
  const iceLights=[0xadceff,0xdbeaff,0xffe5bc,0xffcf8e,0xe6f1ff];
  // Three strands: a fine guiding wire, a densely beaded core, and frost dust across its folds.
  for(let i=0;i<6100;i++){
    const t=random(), p=spiral(t), angle=6.05*tau*t+.42;
    const fold=.5+.5*Math.cos(angle*1.9+t*3.);
    const tight=i%4===0;
    const scatter=tight?.015:.048+.135*fold;
    const dy=(random()+random()-1)*scatter;
    const dr=(random()+random()-1)*scatter*1.15;
    p.x+=Math.cos(angle)*dr;
    p.y+=dy+.045*Math.sin(3.*angle+t*3.)*(1.-t);
    p.z+=Math.sin(angle)*dr;
    const size=tight?range(.062,.128):range(.022,.094);
    lamps.push([p,iceLights[Math.floor(random()*iceLights.length)],size]);
  }
  for(let i=0;i<980;i++){
    const t=random(), r=radiusAt(t)*range(.88,1.115), p=point(random()*tau,r,.74+t*4.74+range(-.05,.05));
    lamps.push([p,random()<.57?0xffcf90:0xd2efff,range(.046,.185)]);
  }
  const orbitLights=[];
  for(let i=0;i<560;i++){
    const p=spiral(i/560,true); orbitLights.push([p,0xffdfb0,i%13===0?.23:range(.032,.082)]);
  }
  orbit.add(makeLights(orbitLights));
  tree.add(makeLights(lamps));

  const metal=(color,roughness=.24)=>new T.MeshStandardMaterial({color,roughness,metalness:.74,envMapIntensity:1.3});
  const metals=[metal(0xe7b765),metal(0xcfd8d3,.18),metal(0xad644a,.24),metal(0x45736c,.2)];
  for(const material of metals){
    material.onBeforeCompile=shader=>{
      shader.uniforms.formationFloor=formationFloor;
      shader.vertexShader='varying float heightOnTree;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n heightOnTree=instanceMatrix[3].y;');
      shader.fragmentShader='uniform float formationFloor; varying float heightOnTree;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','if(heightOnTree<formationFloor)discard;\n#include <opaque_fragment>');
    };
  }
  const sphere=new T.SphereGeometry(1,16,12);
  const dummy=new T.Object3D();
  for(let flavor=0;flavor<4;flavor++){
    const count=flavor===0?33:17;
    const ornaments=new T.InstancedMesh(sphere,metals[flavor],count);
    for(let i=0;i<count;i++){
      const t=range(.025,.89), a=(i*.6180339+flavor*.16)*tau, size=range(.046,.108)*(1-.36*t);
      dummy.position.copy(point(a,radiusAt(t)*range(.90,.995),.71+t*4.68));
      dummy.scale.setScalar(size); dummy.updateMatrix(); ornaments.setMatrixAt(i,dummy.matrix);
    }
    tree.add(ornaments);
  }

  // A double-sided, faceted five-point star with a shallow ridge on each ray.
  const starPos=[],starTint=[];
  function starFace(a,b,c,hex){
    for(const v of [a,b,c]){starPos.push(...v.toArray());starTint.push(...new T.Color(hex).toArray());}
  }
  const front=vec(0,0,.145),back=vec(0,0,-.105),edges=[];
  for(let i=0;i<10;i++){
    const a=Math.PI/2+i*Math.PI/5,r=i%2===0?.32:.142;
    edges.push(vec(Math.cos(a)*r,Math.sin(a)*r,0));
  }
  for(let i=0;i<10;i++){
    const a=edges[i],b=edges[(i+1)%10];
    starFace(front,a,b,i%2===0?0xffe4a1:0xac6e33);
    starFace(back,b,a,i%2===0?0xe8b767:0x91552c);
  }
  const starGeo=geoFrom(starPos);starGeo.setAttribute('color',new T.Float32BufferAttribute(starTint,3));starGeo.computeVertexNormals();
  const star=new T.Mesh(starGeo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.62,roughness:.24,emissive:0xffebbf,emissiveIntensity:.36}));
  star.position.y=top+.19;tree.add(star);

  // Soft, camera-facing diffraction at the star, held at a constant exposure.
  const flareCanvas=document.createElement('canvas');flareCanvas.width=512;flareCanvas.height=128;
  const ctx=flareCanvas.getContext('2d');
  const flarePixels=ctx.createImageData(512,128);
  for(let y=0;y<128;y++){
    for(let x=0;x<512;x++){
      const dx=(x-255.5)/256,dy=(y-63.5)/64;
      const radius=Math.hypot(dx*3.8,dy);
      const core=Math.exp(-radius*radius*125);
      const halo=.24*Math.exp(-radius*radius*12);
      const horizontal=.49*Math.exp(-Math.abs(dx)*5.1-dy*dy*1400);
      const vertical=.21*Math.exp(-Math.abs(dy)*6.-dx*dx*19000);
      const alpha=Math.min(1,core+halo+horizontal+vertical);
      const i=(y*512+x)*4;
      flarePixels.data.set([255,241,212,Math.round(alpha*255)],i);
    }
  }
  ctx.putImageData(flarePixels,0,0);
  const flareMap=new T.CanvasTexture(flareCanvas);flareMap.colorSpace=T.SRGBColorSpace;
  const flare=new T.Sprite(new T.SpriteMaterial({map:flareMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  flare.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= diffuseColor.a;');
  };
  flare.scale.set(5.7,1.46,1);flare.position.copy(star.position);tree.add(flare);
  const comet=new T.Sprite(flare.material.clone()); set.add(comet);
  const flyingStar=new T.Mesh(starGeo,new T.MeshBasicMaterial({color:0xffe7ad,side:T.DoubleSide}));
  set.add(flyingStar);
  const overture=createSolsticeOverture(set,pixelScale,star.position.y,radiusAt,random);

  // Two distant, slow-opening bursts echo the fairy lights without changing scene brightness.
  const burstVertices=[],burstSpeed=[],burstTint=[];
  for(let i=0;i<580;i++){
    const a=random()*tau, cos=range(-1,1), sin=Math.sqrt(1-cos*cos);
    burstVertices.push(Math.cos(a)*sin,cos,Math.sin(a)*sin);
    burstSpeed.push(range(.48,1.08));
    burstTint.push(random());
  }
  const burstGeo=geoFrom(burstVertices);
  burstGeo.setAttribute('speed',new T.Float32BufferAttribute(burstSpeed,1));
  burstGeo.setAttribute('tint',new T.Float32BufferAttribute(burstTint,1));
  const bursts=[];
  for(const [x,y,z,delay] of [[-6.2,5.15,-8.5,5],[6.9,6.0,-11,11.5]]){
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{age:{value:0},pixelScale},
      vertexShader:`attribute float speed,tint;uniform float age,pixelScale;varying float light,shade;
      void main(){float spread=1.24*(1.-exp(-age*.89));vec3 p=position*spread*speed;
        p.y-=age*age*.047;vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;gl_PointSize=clamp(.039*pixelScale/-mv.z,1.,4.);
        light=smoothstep(.1,.74,age)*(1.-smoothstep(.82+speed,3.4+speed*.7,age));shade=tint;}`,
      fragmentShader:`varying float light,shade;void main(){float r=length(gl_PointCoord*2.-1.);
        if(r>1.)discard;vec3 c=mix(vec3(.42,.63,.58),vec3(.92,.67,.33),shade);
        gl_FragColor=vec4(c*light*exp(-r*r*3.)*.69,1.);}`});
    const burst=new T.Points(burstGeo,mat);burst.position.set(x,y,z);burst.frustumCulled=false;scene.add(burst);
    bursts.push({burst,delay});
  }
  const snowPositions=[],snowSize=[];
  for(let i=0;i<1250;i++){
    snowPositions.push(range(-13,13),range(0,11),range(-17,7)); snowSize.push(range(.019,.069));
  }
  const snowGeo=geoFrom(snowPositions);snowGeo.setAttribute('size',new T.Float32BufferAttribute(snowSize,1));
  const snow=new T.Points(snowGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time,pixelScale},
    vertexShader:`attribute float size; uniform float time,pixelScale; varying float strength;
      void main(){vec3 p=position;float pace=.09+size*3.;
      p.y=mod(p.y-time*pace,11.);p.x+=.29*sin(time*.27+p.z+p.y*.58)+.09*sin(time*.61+p.z);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(size*pixelScale/max(1.,-mv.z),1.,12.);
      strength=clamp(1.2+mv.z*.023,.16,.86)*smoothstep(.01,.28,p.y);}`,
    fragmentShader:`varying float strength;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;
      gl_FragColor=vec4(.81,.90,.94,strength*exp(-r*r*3.3));}`
  }));
  snow.frustumCulled=false;scene.add(snow);

  let targetAngle=0, angle=0, lean=0, targetLean=0, clock=0, last=0, frame=0, reflectFrame=0;
  let viewDistance=12, basePixelScale=600;
  updateLens = ({scale,x,y}) => {
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    if (scale===1) camera.clearViewOffset();
    else {
      const extent=.5/scale;
      camera.setViewOffset(w,h,w*(x-extent),h*(y-extent),w/scale,h/scale);
    }
    skyMaterial.uniforms.lens.value.set(x,1-y,scale);
    pixelScale.value=basePixelScale*scale;
    reflectFrame=0;
    requestFrame();
  };
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,w<700?1.45:1.65));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const fovFactor=2*Math.tan(T.MathUtils.degToRad(camera.fov/2));
    viewDistance=Math.max(7.88/fovFactor,5.08/(camera.aspect*fovFactor));
    const size=renderer.getDrawingBufferSize(groundMaterial.uniforms.resolution.value);
    reflection.setSize(Math.max(1,Math.round(size.x*.5)),Math.max(1,Math.round(size.y*.5)));
    bloom.resize(size.x,size.y);
    basePixelScale=size.y/fovFactor;skyMaterial.uniforms.aspect.value=w/h;
    updateLens(viewport.view);
  }
  function requestFrame(){if(!frame&&!document.hidden) frame=requestAnimationFrame(render);}
  function render(now){
    frame=0;if(document.hidden||renderer.getContext().isContextLost()) return;
    const dt=last?Math.min((now-last)/1000,.25):0;last=now;
    const animate=!motion.matches || (replayRequested && clock<14.55);
    if(animate) clock+=dt;
    const age=animate?clock:14.55;
    time.value=age;
    const easing=animate?1-Math.exp(-dt*6):1;
    angle=mix(angle,targetAngle,easing);lean=mix(lean,targetLean,easing);
    const push=smooth(age,4.8,11.4);
    const azimuth=angle+mix(-.19,.18,push)+.11*Math.sin(age*.16);
    const distance=viewDistance*mix(1.36,.957,push)*(1-.019*Math.sin((age-10)*.32)*push);
    camera.position.set(Math.sin(azimuth)*distance,3.15+lean+.47*(1.-push),Math.cos(azimuth)*distance);
    camera.lookAt(0,mix(2.74,2.62,push)+lean*.12,0);
    skyMaterial.uniforms.pan.value=Math.sin(azimuth)*.23;

    // After the crown strike, the materialisation front descends through every branch and lamp.
    tree.visible=age>=4.22;
    const crown=smooth(age,4.22,4.77);
    const formation=smooth(age,5.02,8.05);
    formationFloor.value=mix(top+.45,-.68,formation);
    trunk.scale.y=formation;
    trunk.position.y=4.85-2.35*formation;
    trunk.visible=formation>.001;
    const gifts=smooth(age,7.26,8.55);
    presents.visible=gifts>0;presents.scale.setScalar(.67+.33*gifts);
    presents.position.y=-.94*(1-gifts);
    const wire=smooth(age,6.1,8.68);
    mainThread.setDrawRange(Math.round((1-wire)*1100),Math.ceil(wire*1100)+1);
    outerThread.setDrawRange(Math.round((1-wire)*540),Math.ceil(wire*540)+1);

    // A common six-second envelope keeps the glow coherent, while the highlights travel independently.
    orbit.rotation.y=.22*Math.sin(age*.27)+.12*Math.max(0,age-8);
    breath.value=.5+.5*Math.cos((age-8.55)*tau/6);
    const impact=Math.exp(-Math.pow((age-4.55)/.47,2));
    star.visible=flare.visible=crown>0;
    star.scale.setScalar(crown*(1+.035*breath.value));
    star.rotation.y=.19*Math.sin(age*.38)+.13;
    star.material.emissiveIntensity=.58+.78*breath.value+.85*impact;
    flare.material.opacity=crown*(.68+.32*breath.value+.65*impact);
    flare.scale.set(5.25+2.4*breath.value+1.7*impact,1.42+.58*breath.value,1);
    overture(age,comet,flyingStar);
    for(const {burst,delay} of bursts){
      const phase=(age-delay)%20;
      burst.visible=animate && phase>=0 && phase<4.3;
      burst.material.uniforms.age.value=Math.max(0,phase);
    }
    if(reflectFrame++%2===0||!animate){
      ice.visible=false;sky.visible=false;snow.visible=false;set.scale.y=-1;
      renderer.setClearColor(0x000000);
      renderer.setRenderTarget(reflection);renderer.render(scene,camera);
      renderer.setRenderTarget(null);set.scale.y=1;
      ice.visible=true;sky.visible=true;snow.visible=true;
    }
    bloom.render(scene,camera);
    if(animate)requestFrame();
  }
  turnCamera=(dx,dy)=>{
    targetAngle-=dx*.009/viewport.view.scale;
    targetLean=T.MathUtils.clamp(targetLean+dy*.007/viewport.view.scale,-.9,1.1);
    requestFrame();
  };
  sceneSurface.addEventListener('keydown',e=>{
    if(usingFilm || (e.key!=='ArrowLeft' && e.key!=='ArrowRight')) return;
    e.preventDefault();targetAngle+=e.key==='ArrowLeft'?-.19:.19;requestFrame();
  });
  function resume(){last=0;reflectFrame=0;requestFrame();}
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(frame);frame=0;}else resume();
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frame);frame=0;playFilm(clock>20.5?14.55:clock,replayRequested);});
  canvas.addEventListener('webglcontextrestored',()=>{clock=film.currentTime||clock;leaveFilm();resume();});
  replayScene=()=>{
    replayRequested=motion.matches;clock=0;targetAngle=angle=0;targetLean=lean=0;resume();
  };
  motion.addEventListener('change',()=>{replayRequested=false;resume();});
  window.addEventListener('resize',resize);
  resize();
}
