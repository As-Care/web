'use strict';

// The wraps, bows and bear are real geometry so the silhouettes also appear in the ice.
function createChristmasGifts() {
  const T = THREE;
  const display = new T.Group();
  const sphere = new T.SphereGeometry(1, 20, 14);
  const v = (x, y, z) => new T.Vector3(x, y, z);
  function matte(color) {
    return new T.MeshStandardMaterial({color, roughness: .83, metalness: .015, envMapIntensity: .42});
  }
  function add(parent, geometry, material, x=0, y=0, z=0) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function oval(parent, material, x, y, z, rx, ry, rz) {
    const mesh = add(parent, sphere, material, x, y, z);
    mesh.scale.set(rx, ry, rz);
    return mesh;
  }

  // Print in the paper itself. The motifs have generous spacing so they survive at phone size.
  function printedPaper(ground, ink, motif) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const ctx = tile.getContext('2d');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = ink;
    for (let row=-1; row<5; row++) {
      for (let col=-1; col<5; col++) {
        const x=col*64+(row%2)*32+28, y=row*64+28;
        ctx.beginPath();
        if (motif === 'stars' && (row+col)%2 === 0) {
          ctx.moveTo(x,y-12); ctx.quadraticCurveTo(x+1,y-2,x+8,y);
          ctx.quadraticCurveTo(x+1,y+2,x,y+12); ctx.quadraticCurveTo(x-2,y+2,x-8,y);
          ctx.quadraticCurveTo(x-1,y-2,x,y-12);
        } else {
          ctx.arc(x,y,motif==='stars'?3:5,0,Math.PI*2);
        }
        ctx.fill();
      }
    }
    const map = new T.CanvasTexture(tile);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return new T.MeshStandardMaterial({map, roughness:.79, metalness:.025, envMapIntensity:.48});
  }
  function silk(color) {
    return new T.MeshPhysicalMaterial({color, side:T.DoubleSide, roughness:.42, metalness:.26,
      sheen:.7, sheenColor:color, sheenRoughness:.42, envMapIntensity:.75});
  }
  const rose = printedPaper('#bf5870','#ecc3ac','stars'), mint = printedPaper('#89b9a6','#e1e5c5','dots');
  const cream = printedPaper('#e9ceb0','#be8e71','stars'), pine = printedPaper('#4a8275','#9db7a0','stars');
  const roseLid=matte(0xce7e8a), mintLid=matte(0x93b8a8), creamLid=matte(0xe1c9ad), pineLid=matte(0x669689);
  const honey=silk(0xca965e), berry=silk(0x9d294b), blush=silk(0xd994a2);
  const gold = new T.MeshStandardMaterial({color:0xefcb88,metalness:.58,roughness:.38});

  // Keep wide faces flat while spending the box subdivisions on the soft paper corners.
  function softBox(w,h,d,radius) {
    const g=new T.BoxGeometry(1,1,1,7,7,7);
    const pos=g.attributes.position, normals=g.attributes.normal, uv=g.attributes.uv;
    const half=v(w/2,h/2,d/2), r=Math.min(radius,w/2,h/2,d/2);
    const inside=half.clone().subScalar(r), low=inside.clone().negate();
    const p=v(0,0,0), core=v(0,0,0), n=v(0,0,0), face=v(0,0,0);
    for (let i=0;i<pos.count;i++) {
      p.fromBufferAttribute(pos,i).multiplyScalar(2);
      for (const axis of ['x','y','z']) {
        const q=p[axis];
        p[axis]=Math.sign(q)*(inside[axis]+r*Math.max(0,(7*Math.abs(q)-1)/6));
      }
      core.copy(p).clamp(low,inside);
      n.subVectors(p,core).normalize();
      p.copy(core).addScaledVector(n,r);
      face.fromBufferAttribute(normals,i);
      const u=face.x ? .5-face.x*p.z/d : .5+(face.z||1)*p.x/w;
      uv.setXY(i,u,face.y ? .5-face.y*p.z/d : .5+p.y/h);
      pos.setXYZ(i,p.x,p.y,p.z); normals.setXYZ(i,n.x,n.y,n.z);
    }
    return g;
  }
  function hatBox(radius,h,bevel) {
    const profile = [[.001,0],[radius-bevel,0],[radius-.27*bevel,.22*bevel],
      [radius,bevel],[radius,h-bevel],[radius-.27*bevel,h-.22*bevel],[radius-bevel,h],[.001,h]];
    const g = new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),48);
    const uv=g.attributes.uv;
    for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*3,g.attributes.position.getY(i)/h);
    return g;
  }

  // Sample a folded strip across as well as along its path. Its centre catches a satin highlight.
  function ribbon(parent,points,width,across,material,{notched=false,loop=false}={}) {
    const path=new T.CatmullRomCurve3(points.map(p=>v(...p)));
    const positions=[],indices=[],uv=[], steps=30, lanes=6;
    for(let i=0;i<=steps;i++) {
      const t=i/steps, tangent=path.getTangentAt(t);
      const side=v(...across);
      if(loop) side.applyAxisAngle(tangent,.66*Math.sin(t*Math.PI*2-.45));
      side.addScaledVector(tangent,-side.dot(tangent)).normalize();
      const normal=new T.Vector3().crossVectors(tangent,side);
      const fullWidth=width*(loop?.42+.58*Math.sin(Math.PI*t)**.55:1);
      for(let j=0;j<=lanes;j++){
        const u=j/lanes, lane=2*u-1;
        const notch=notched?.12*(1-Math.abs(lane))*T.MathUtils.smoothstep(t,.8,1):0;
        const vertex=path.getPointAt(t-notch).addScaledVector(side,lane*fullWidth/2)
          .addScaledVector(normal,(1-lane*lane)*fullWidth*.105);
        positions.push(vertex.x,vertex.y,vertex.z);uv.push(u,t);
        if(i<steps&&j<lanes){
          const a=i*(lanes+1)+j,b=a+lanes+1;
          indices.push(a,b,a+1,a+1,b,b+1);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();add(parent,g,material);
  }
  function bow(parent,w,h,d,material) {
    const tie=new T.Group();tie.position.y=h+.015;
    tie.rotation.y=-.14;parent.add(tie);
    for(const sign of [-1,1]){
      const side=sign<0?1:.87;
      const loop=[[0,.07,0],[.13,.16,-.025],[.33,.26,-.05],[.45,.22,-.009],
        [.43,.12,.045],[.28,.085,.074],[.09,.085,.04],[0,.07,0]]
        .map(([x,y,z])=>[sign*x*w,y*w*side,z*w]);
      ribbon(tie,loop,w*.21,[0,.68,1],material,{loop:true});
      const tail=[[0,.069*w,0],[sign*.09*w,.056*w,.13*d],[sign*.17*w,.026*w,.37*d],
        [sign*.20*w,-.008*w,.51*d],[sign*.24*w,-.12*w,.56*d],[sign*.29*w,-.21*w,.545*d]];
      ribbon(tie,tail,w*.135,[1,0,0],material,{notched:true});
    }
    const knot=oval(tie,material,0,.081*w,.035*w,.112*w,.082*w,.094*w);
    knot.rotation.z=-.13;
  }
  function parcel({x,z,w,h,d,angle,wrap,lid,sash,round=false,bowed=true}) {
    const gift=new T.Group();
    gift.position.set(x,.012,z);gift.rotation.y=angle;display.add(gift);
    const lip=h*.21, top=h+.012;
    if(round){
      add(gift,hatBox(w/2,h-.02,.022),wrap);
      add(gift,hatBox(w*.524,lip,.025),lid,0,h-lip);
      add(gift,hatBox(w*.526,.022,.006),sash,0,h-lip+.025);
    } else {
      add(gift,softBox(w,h-.025,d,.047),wrap,0,(h-.025)/2);
      add(gift,softBox(w*1.047,lip,d*1.05,.034),lid,0,h-lip/2);
      // A narrow band follows the lid overhang and sits on each face.
      const half=d/2, edge=half*1.05;
      ribbon(gift,[[0,.012,-half-.004],[0,h-lip-.015,-half-.004],[0,h-lip+.012,-edge-.008],
        [0,h-.022,-edge-.008],[0,top,-edge+.033],[0,top,0],[0,top,edge-.033],
        [0,h-.022,edge+.008],[0,h-lip+.012,edge+.008],[0,h-lip-.015,half+.004],[0,.012,half+.004]],
        w*.15,[1,0,0],sash);
    }
    if(bowed) bow(gift,w,top,d,sash);
    return gift;
  }

  // A tiny felt cub peeks over the lid with its paws on the rim.
  function bearKeepsake(){
    const gift=parcel({x:.04,z:1.90,w:.59,h:.275,d:.59,angle:.14,wrap:cream,lid:roseLid,sash:berry,round:true,bowed:false});
    const fur=matte(0xae714b), biscuit=matte(0xe8be91), cocoa=matte(0x382629), cheeks=matte(0xd88b80);
    oval(gift,fur,0,.329,.043,.158,.117,.133);
    const neck=oval(gift,berry,0,.349,.083,.158,.039,.118);
    neck.rotation.z=-.065;
    const head=new T.Group();head.position.set(0,.489,.024);head.rotation.z=-.095;gift.add(head);
    oval(head,fur,0,0,0,.228,.197,.174);
    for(const side of [-1,1]){
      oval(head,fur,side*.169,.153,-.01,.091,.094,.064);
      oval(head,biscuit,side*.174,.158,.041,.048,.051,.024);
      oval(head,cocoa,side*.084,.025,.158,.021,.025,.016);
      oval(head,creamLid,side*.084-.005,.032,.171,.005,.006,.004);
      oval(head,cheeks,side*.135,-.031,.138,.036,.019,.014);
      oval(gift,fur,side*.151,.306,.191,.069,.052,.079);
    }
    oval(head,biscuit,0,-.054,.158,.093,.065,.041);
    oval(head,cocoa,0,-.025,.193,.033,.022,.016);
    const smile=new T.CatmullRomCurve3([v(-.033,-.071,.196),v(-.016,-.078,.199),v(0,-.066,.201),v(.016,-.078,.199),v(.033,-.071,.196)]);
    add(head,new T.TubeGeometry(smile,14,.004,5,false),cocoa);
  }
  function starCharm(gift,w,h,d) {
    const chain=new T.CatmullRomCurve3([v(-.02,h+.034,0),v(-.24*w,h+.028,d*.35),
      v(-.3*w,h-.012,d*.55),v(-.27*w,h-.13,d*.57)]);
    add(gift,new T.TubeGeometry(chain,18,.008,5,false),gold);
    const star=new T.Shape();
    for(let i=0;i<10;i++){
      const angle=Math.PI*.5+i*Math.PI/5,r=i%2===0?.082:.041;
      const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
      if(i===0) star.moveTo(x,y); else star.lineTo(x,y);
    }
    star.closePath();
    const charm=add(gift,new T.ExtrudeGeometry(star,{depth:.016,bevelEnabled:true,bevelSize:.005,bevelThickness:.004,bevelSegments:2}),
      gold,-.27*w,h-.19,d*.57);
    charm.rotation.z=-.19;
  }

  const roseGift=parcel({x:-1.20,z:1.58,w:.83,h:.455,d:.65,angle:-.20,wrap:rose,lid:roseLid,sash:honey});
  starCharm(roseGift,.83,.455,.65);
  parcel({x:-1.78,z:.71,w:.48,h:.64,d:.46,angle:.27,wrap:pine,lid:pineLid,sash:blush});
  parcel({x:1.14,z:1.49,w:.74,h:.43,d:.74,angle:.32,wrap:mint,lid:mintLid,sash:berry,round:true});
  parcel({x:1.73,z:.70,w:.53,h:.57,d:.49,angle:-.16,wrap:cream,lid:creamLid,sash:blush});
  parcel({x:-1.47,z:-.79,w:.71,h:.38,d:.51,angle:-1.87,wrap:mint,lid:mintLid,sash:berry});
  parcel({x:.12,z:-1.55,w:.62,h:.50,d:.62,angle:3.03,wrap:rose,lid:roseLid,sash:honey,round:true});
  parcel({x:1.23,z:-1.02,w:.58,h:.41,d:.49,angle:2.36,wrap:pine,lid:pineLid,sash:honey});
  bearKeepsake();

  // The parcels move as one. Batch their static pieces by material for the scene and reflection passes.
  display.updateMatrixWorld(true);
  const batches=new Map();
  display.traverse(piece=>{
    if(!piece.isMesh) return;
    const g=piece.geometry.clone().applyMatrix4(piece.matrixWorld);
    const geom=g.index?g.toNonIndexed():g;
    if(!batches.has(piece.material)) batches.set(piece.material,{position:[],normal:[],uv:[]});
    const batch=batches.get(piece.material);
    for(const attribute of ['position','normal','uv']) batch[attribute].push(...geom.attributes[attribute].array);
  });
  const result=new T.Group();
  for(const [material,attributes] of batches){
    const geometry=new T.BufferGeometry();
    for(const [name,values] of Object.entries(attributes))
      geometry.setAttribute(name,new T.Float32BufferAttribute(values,name==='uv'?2:3));
    add(result,geometry,material);
  }
  return result;
}
