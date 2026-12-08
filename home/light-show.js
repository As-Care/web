// The first star traces a complete tree in empty air. Its impact sends light back down to the lake.
function createSolsticeOverture(parent, pixelScale, tip, radiusAt, random) {
  const T=THREE, tau=Math.PI*2;
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const entryAngle=1.16;
  const foot=v(2.21*Math.cos(entryAngle),.29,2.21*Math.sin(entryAngle));
  const dive=new T.CatmullRomCurve3([v(-1.86,3.94,-1.1),v(-.59,3.29,.12),v(.56,1.92,1.03),
    v(1.57,.66,1.53),foot],false,'centripetal');
  function trailPoint(u) {
    if(u<=.28)return dive.getPoint(u/.28);
    const t=(u-.28)/.72, angle=entryAngle+t*tau*4.18;
    const r=(radiusAt(t)+.18*(1-t))*(1-.15*Math.sin(Math.PI*t));
    return v(r*Math.cos(angle),.29+(tip-.29)*t,r*Math.sin(angle));
  }
  const uniforms={head:{value:0},fade:{value:1},pixelScale};
  const trail=[],pathU=[],width=[],offset=[];
  for(let i=0;i<4700;i++){
    const u=i/4699, p=trailPoint(u);
    const seed=random();
    const spread=seed>.42?.032+.14*random()**3:.007;
    const a=random()*tau, b=random()*tau;
    p.x+=spread*Math.cos(a);p.y+=spread*.76*Math.sin(b);p.z+=spread*Math.sin(a);
    trail.push(p.x,p.y,p.z);pathU.push(u);
    width.push(seed>.977?.15+random()*.12:.018+random()*.075);offset.push(random());
  }
  function geometry(positions) {
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));return g;
  }
  const trailGeo=geometry(trail);
  for(const [name,data] of [['uPath',pathU],['uSize',width],['seed',offset]])trailGeo.setAttribute(name,new T.Float32BufferAttribute(data,1));
  const trailMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float uPath,uSize,seed;uniform float head,fade,pixelScale;varying float gain,lum;
      void main(){float d=head-uPath;
        gain=step(0.,d)*fade*(.40+2.6*exp(-d*18.)+.24*seed)*mix(smoothstep(.0,.05,uPath),1.,step(.28,uPath));
        gain*=mix(exp(-max(d,0.)*9.),1.,smoothstep(.26,.31,uPath));
        lum=seed;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(uSize*(1.+exp(-abs(d)*52.))*pixelScale/-mv.z,1.25,65.);}`,
    fragmentShader:`varying float gain,lum;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>1.||gain<.001)discard;
      vec3 tint=mix(vec3(.66,.84,1.),vec3(1.,.85,.56),lum);
      float spark=exp(-16.*r)+.17*exp(-3.5*r);
      gl_FragColor=vec4(tint*gain*spark,1.);}`
  });
  const dust=new T.Points(trailGeo,trailMat);parent.add(dust);
  const threadGeo=new T.BufferGeometry().setFromPoints(Array.from({length:1251},(_,i)=>trailPoint(i/1250)));
  const thread=new T.Line(threadGeo,new T.LineBasicMaterial({color:0xffeacf,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));parent.add(thread);

  // A ring breaks into sparks at the crown, followed by a second expanding ring on the ice.
  const eventGeo=geometry(Array.from({length:2400*3},()=>random()));
  const eventsMat=new T.ShaderMaterial({
    uniforms:{age:{value:0},pixelScale,height:{value:tip}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float age,pixelScale,height;varying float gain;varying vec3 tint;
      void main(){
        vec3 s=position;float a=s.x*6.283185;float t,r,y;
        if(s.z<.34){
          t=age-4.25;r=max(0.,t)*1.92+.037*sin(s.y*48.)+.019*cos(a*12.);
          y=height+.19*(s.y-.5)+.1*t;
          gain=smoothstep(0.,.19,t)*(1.-smoothstep(.42,1.68,t));
        }else if(s.z<.67){
          t=age-4.25-s.y*.54;float f=clamp(t/1.59,0.,1.);
          r=.05+.42*(1.-f)*s.z+.30*f*s.y;y=height-(height-.08)*f*f;
          a+=f*3.;gain=smoothstep(0.,.12,t)*(1.-smoothstep(1.4,1.67,t));
        }else{
          t=age-5.65-s.y*.24;r=max(0.,t)*1.94+.15*s.y;
          y=.045+.13*sin(s.y*3.14)*exp(-max(0.,t)*2.);
          gain=smoothstep(0.,.22,t)*(1.-smoothstep(.55,2.25,t));
        }
        vec3 p=vec3(cos(a)*r,y,sin(a)*r);
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((.025+.047*s.y)*pixelScale/-mv.z,1.5,29.);
        tint=mix(vec3(.48,.76,1.),vec3(1.,.88,.68),s.x);
      }`,
    fragmentShader:`varying float gain;varying vec3 tint;void main(){vec2 d=gl_PointCoord*2.-1.;
      float r=dot(d,d);if(r>1.||gain<.001)discard;gl_FragColor=vec4(tint*gain*1.25*exp(-5.*r),1.);}`
  });
  const rings=new T.Points(eventGeo,eventsMat);rings.frustumCulled=false;parent.add(rings);

  // A pair of particle streams sweep behind the completed crown once the star is lit.
  const streams=new T.Points(geometry(Array.from({length:2600*3},()=>random())),new T.ShaderMaterial({
    uniforms:{age:{value:0},pixelScale},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float age,pixelScale;varying float gain;varying vec3 tint;
      void main(){vec3 s=position;float side=step(.5,s.y);float t=age-8.5;
        float f=s.x;float head=clamp(t/2.25,0.,1.);
        gain=smoothstep(0.,.15,t)*(1.-smoothstep(2.2,3.6,t))*step(f,head)*(.31+1.2*exp(-max(0.,head-f)*12.));
        float x=mix(-8.,8.,f);float y=4.88+.31*side+.017*x*x+.48*sin(f*6.28+side*.74)+.13*(s.z-.5);
        vec4 mv=modelViewMatrix*vec4(x,y,-3.+.9*sin(f*4.)+.17*(s.y-.5),1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((.014+.044*s.z)*pixelScale/-mv.z,1.25,16.);
        tint=mix(vec3(1.,.64,.26),vec3(.54,.83,1.),side);
      }`,
    fragmentShader:`varying vec3 tint;varying float gain;void main(){vec2 d=gl_PointCoord*2.-1.;gl_FragColor=vec4(tint*gain*exp(-5.*dot(d,d)),1.);}`
  }));streams.frustumCulled=false;parent.add(streams);
  return function update(age, comet, flyingStar) {
    const head=T.MathUtils.smoothstep(age,.12,4.32);
    const visibility=1-T.MathUtils.smoothstep(age,4.55,5.86);
    uniforms.head.value=head;uniforms.fade.value=visibility;
    dust.visible=thread.visible=visibility>.001;
    threadGeo.setDrawRange(0,Math.floor(head*1250)+1);thread.material.opacity=.60*visibility;
    comet.visible=flyingStar.visible=age<4.78;
    if(comet.visible){
      comet.position.copy(trailPoint(head));flyingStar.position.copy(comet.position);
      const intensity=(.32+.68*T.MathUtils.smoothstep(age,0,.34))*(1-T.MathUtils.smoothstep(age,4.3,4.78));
      comet.material.opacity=intensity;comet.scale.set(3.3+1.3*intensity,1.08,1);
      flyingStar.scale.setScalar(.36*intensity);flyingStar.rotation.set(.08,age*1.9,age*.58);
    }
    rings.visible=age>=4.25&&age<8.15;eventsMat.uniforms.age.value=age;
    streams.visible=age>=8.5&&age<12.1;streams.material.uniforms.age.value=age;
  };
}
