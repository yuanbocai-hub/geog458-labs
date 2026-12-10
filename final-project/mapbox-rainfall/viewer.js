'use strict';

const regionalAssets = new URL('.', document.currentScript.src);
let unifiedAssets;
let inletTrace;

function loadMapbox() {
  if (window.mapboxgl) return Promise.resolve();
  const script = document.createElement('script');
  script.src = 'https://api.mapbox.com/mapbox-gl-js/v3.36.0/mapbox-gl.js';
  return new Promise((resolve, reject) => {
    script.addEventListener('load', resolve, {once:true});
    script.addEventListener('error', () => reject(new Error('Could not load Mapbox GL JS.')), {once:true});
    document.head.append(script);
  });
}

// Original project geometry uses 30 m UTM grid coordinates. Mapbox controls the
// camera and displays the reprojected image layers. The existing annotations
// use that camera and the same original geometry for selection and analysis.
window.zhenlongRegionalMap = {
  ready:false,
  map:null,
  inspectedBasin:null,
  inspection:0,
  files:new Map(),
  masks:new Map(),
  geographicCache:new WeakMap(),

  coordinate(x,y) {
    const grid=unifiedAssets.grid;
    const column=(x-grid.left)/grid.step, row=(y-grid.top)/grid.step;
    const c=fract(Math.floor(column),0,grid.cols-2), r=fract(Math.floor(row),0,grid.rows-2);
    const u=column-c, v=row-r;
    const i=r*grid.cols+c;
    const a=grid.points[i], b=grid.points[i+1], s=grid.points[i+grid.cols], t=grid.points[i+grid.cols+1];
    return [0,1].map(k=>a[k]*(1-u)*(1-v)+b[k]*u*(1-v)+s[k]*(1-u)*v+t[k]*u*v);
  },
  gridPoint(lngLat) {
    let [x,y]=[view.x,view.y];
    for (let i=0;i<4;i++) {
      const a=this.coordinate(x,y), b=this.coordinate(x+1,y), c=this.coordinate(x,y+1);
      const p=b[0]-a[0], q=c[0]-a[0], r=b[1]-a[1], s=c[1]-a[1];
      const d=lngLat.lng-a[0], e=lngLat.lat-a[1];
      const determinant=p*s-q*r;
      x+=(d*s-e*q)/determinant;
      y+=(p*e-r*d)/determinant;
    }
    return [x,y];
  },
  project(point) {
    let geographic=this.geographicCache.get(point);
    if (!geographic) {
      geographic=this.coordinate(...point);
      this.geographicCache.set(point,geographic);
    }
    const {x,y}=this.map.project(geographic);
    return [x,y];
  },
  bounds(frame) {
    const [x0,y0,x1,y1]=frame, bounds=new mapboxgl.LngLatBounds();
    for (const x of [x0,x1]) for(const y of [y0,y1]) bounds.extend(this.coordinate(x,y));
    return bounds;
  },
  fit(frame,fitHeight=height,opening=false) {
    const below=Math.max(0,height-fitHeight);
    const padding=opening ? 14 : {top:32,bottom:42+below,left:29,right:29};
    if (!opening && width<600) $('#map .legend-toggle').open=false;
    this.map.fitBounds(this.bounds(frame),{padding,duration:0,maxZoom:opening?12:13.2});
  },
  zoom(factor) {
    this.map.zoomTo(this.map.getZoom()+Math.log2(factor),{duration:160});
  },
  syncView() {
    [view.x,view.y]=this.gridPoint(this.map.getCenter());
    const left=this.project([view.x-50,view.y]),right=this.project([view.x+50,view.y]);
    view.zoom=Math.hypot(right[0]-left[0],right[1]-left[1])/100;
  },
  syncLayers({showRain,showChannels,hasRunoff,receivingBasin,impactsOn}) {
    const showBasin=receivingBasin && (selected.kind!=='river-confluence'||showFullReceivingDivide);
    const pair=upstreamSection.value+'-'+downstreamSection.value;
    this.setTexture('satellite',showRain?'rain-terrain.jpg':'terrain.jpg');
    this.setTexture('daily-rainfall',showRain?'rain-'+day+'.png':null);
    this.setTexture('rainstorm-extent',layerOn('storm')?'storm-'+day+'.png':null);
    this.setTexture('receiving-basin',showBasin?'river-basin-'+activeBasin+'.png':null);
    this.setTexture('catchment',this.inspectedBasin?null:comparePanel.open?'compare-'+pair+'.png':!selected.contextOnly?selected.id+'.png':null);
    const opacity=activeBasin?.24:hasRunoff?.5:.88;
    this.setTexture('major-channels',showChannels?'network-main.png':null,opacity);
    this.setTexture('minor-channels',showChannels&&view.zoom>=.94?'network-minor.png':null,opacity);
    this.setTexture('receiving-channels',showChannels&&receivingBasin?'river-network-'+activeBasin+'.png':null);
    this.setTexture('reservoir-water',impactsOn?'reservoir-failure-water.png':'reservoir-focus-water.png');
  },
  setTexture(id,file,opacity=1) {
    const texture=unifiedAssets.textures[file];
    const prev=this.files.get(id);
    if (!texture) {
      if (prev?.visible) {
        this.map.setLayoutProperty(id,'visibility','none');
        prev.visible=false;
      }
      return;
    }
    if (prev?.file!==file) {
      this.map.getSource(id).updateImage({url:texture.url,coordinates:texture.corners});
    }
    if (!prev?.visible) this.map.setLayoutProperty(id,'visibility','visible');
    if (prev?.opacity!==opacity) this.map.setPaintProperty(id,'raster-opacity',opacity);
    if (prev?.file!==file||!prev.visible||prev.opacity!==opacity) this.files.set(id,{file,opacity,visible:true});
  },
  async mask(file,frame,point) {
    if (!embeddedAssets[file] || !inside(point,frame)) return false;
    if (!this.masks.has(file)) {
      const image = new Image();
      image.src = embeddedAssets[file];
      this.masks.set(file,image.decode().then(()=>{
        const buffer=document.createElement('canvas');
        buffer.width=image.naturalWidth;
        buffer.height=image.naturalHeight;
        const pixelContext=buffer.getContext('2d',{willReadFrequently:true});
        pixelContext.drawImage(image,0,0);
        return pixelContext;
      }));
    }
    const mask=await this.masks.get(file);
    const [x0,y0,x1,y1]=frame;
    const x=Math.floor((point[0]-x0)*mask.canvas.width/(x1-x0));
    const y=Math.floor((point[1]-y0)*mask.canvas.height/(y1-y0));
    return mask.getImageData(x,y,1,1).data[3]>20;
  },
  async inspect(event) {
    const ticket=++this.inspection;
    const point=this.gridPoint(event.lngLat), full=[0,0,...data.size];
    const candidates=data.nodes.filter(node=>!node.contextOnly&&!node.outsideExtent&&node.area&&inside(point,node.bounds ?? full))
      .sort((a,b)=>a.area-b.area);
    const matches=await Promise.all(candidates.map(node=>this.mask(node.id+'.png',node.catchmentFrame??full,point)));
    if (ticket!==this.inspection) return;
    const item=candidates[matches.indexOf(true)];
    tooltip(null);
    if (item) {
      comparePanel.open=false;
      choose(item.id);
      return;
    }
    const basins=Object.entries(data.riverBasins)
      .filter(([,basin])=>inside(point,basin.divideBounds??basin.bounds))
      .sort(([,a],[,b])=>(a.areaKm2??Infinity)-(b.areaKm2??Infinity));
    const regional=await Promise.all(basins.map(([id,basin])=>this.mask('river-basin-'+id+'.png',basin.frame??full,point)));
    if(ticket!==this.inspection) return;
    const entry=basins[regional.indexOf(true)];
    if (entry) {
      comparePanel.open=false;
      this.inspectedBasin=entry[0];
      activeBasin=entry[0];
      showFullReceivingDivide=true;
      $('#section-single').dataset.basinOnly='true';
      select.value='';
      for(const {marker} of profilePoints) marker.setAttribute('aria-pressed','false');
      $('#profile-note').textContent='Select a marked confluence or Liulan Reservoir to link this profile to the map.';
      updateRiverBasin();
      draw();
    }
    $('#map-pick-status').textContent=entry?'Selected '+entry[1].name+'.':'No delineated catchment or river basin at this point.';
  },
  async start() {
    const [manifest] = await Promise.all([
      fetch(new URL('layers.json', regionalAssets)).then(response => {
        if (!response.ok) throw new Error('Unable to load regional map layers (' + response.status + ').');
        return response.json();
      }),
      loadMapbox()
    ]);
    for (const texture of Object.values(manifest.textures)) {
      texture.url = new URL(texture.path, regionalAssets).href;
    }
    unifiedAssets = manifest;
    inletTrace = manifest.inletTrace;
    this.install();
  },
  install() {
    if (!window.mapboxgl?.supported()) return;
    const slots=[
      ['satellite','rain-terrain.jpg'], ['daily-rainfall','rain-'+day+'.png'],
      ['rainstorm-extent','storm-0.png'], ['receiving-basin','river-basin-zhenlong.png'],
      ['catchment','compare-2-4.png'], ['major-channels','network-main.png'],
      ['minor-channels','network-minor.png'], ['receiving-channels','river-network-zhenlong.png'],
      ['reservoir-water','reservoir-failure-water.png']
    ];
    const sources={}, layers=[{id:'background',type:'background',paint:{'background-color':'#353f3b'}}];
    for (const [index,[id,file]] of slots.entries()) {
      const texture=unifiedAssets.textures[file],visible=index<2;
      sources[id]={type:'image',url:texture.url,coordinates:texture.corners};
      layers.push({id,source:id,type:'raster',layout:{visibility:visible?'visible':'none'},
        paint:{'raster-resampling':id==='satellite'?'linear':'nearest','raster-fade-duration':0}});
      this.files.set(id,{file,visible,opacity:1});
    }
    const renderer=new mapboxgl.Map({
      container:'main-mapbox',accessToken:'pk.eyJ1IjoiZG91ZG91MDEyODE5IiwiYSI6ImNtdjdvZDN3ZzA5a3AyenEwZTV4ZnBwYnIifQ.pCGIuHdjcxeJ9ZO5WaiEWw',style:{version:8,sources,layers},
      projection:'mercator',bounds:this.bounds(data.focus),fitBoundsOptions:{padding:14,duration:0},
      minZoom:7,maxZoom:14,renderWorldCopies:false,dragRotate:false,pitchWithRotate:false,
      scrollZoom:false,doubleClickZoom:false,attributionControl:false,
      language:'en'
    });
    this.map=renderer;
    renderer.touchZoomRotate.disableRotation();
    renderer.addControl(new mapboxgl.ScaleControl({unit:'metric',maxWidth:96}),'bottom-left');
    renderer.on('load',()=>{
      this.ready=true;
      map.classList.add('mapbox-active');
      canvas.setAttribute('aria-hidden','true');
      this.syncView();
      draw();
    });
    renderer.on('move',()=>{
      if(this.ready){this.syncView();draw();}
    });
    renderer.on('dragstart',()=>{this.inspection++;tooltip(null);});
    renderer.on('click',event=>{
      if(this.ready)this.inspect(event).catch(()=>{$('#map-pick-status').textContent='Unable to identify the catchment at this point.';});
    });
  }
};
window.zhenlongRegionalMap.placeLabels = function() {
  const visible=mapButtons.filter(({button})=>!button.hidden&&button.querySelector('.node-label'));
  visible.sort((a,b)=>Number(b.item.id===selected.id)-Number(a.item.id===selected.id));
  const placed=[];
  for (const {button} of visible) {
    const label=button.querySelector('.node-label');
    const position=label.getBoundingClientRect();
    const overlaps=placed.some(other=>position.left<other.right+4&&position.right>other.left-4&&
      position.top<other.bottom+3&&position.bottom>other.top-3);
    button.classList.toggle('muted-overlap',overlaps);
    if (!overlaps) placed.push(position);
  }
};
function inside([x,y],[l,t,r,b]) {return x>=l&&x<r&&y>=t&&y<b;}
window.zhenlongRegionalMap.drawDownstreamRoute = function(showChannels) {
  $('#downstream-key').hidden=true;
  if (!showChannels || comparePanel.open || unified.inspectedBasin) return;
  const branch=inletTrace.branches.find(item=>'tributary-'+item.number===selected.id);
  const start=inletTrace.sites[selected.id]??branch?.entry;
  if (start === undefined || selected.kind === 'reservoir') return;
  $('#downstream-key').hidden=false;
  const geographic=branch?branch.path.concat(inletTrace.route.slice(start+1)):inletTrace.route.slice(start);
  const route=new Path2D();
  for (const [i,point] of geographic.entries()) {
    const {x,y}=unified.map.project(point);
    if(i)route.lineTo(x,y);else route.moveTo(x,y);
  }
  ctx.save();
  ctx.lineCap='round';
  ctx.strokeStyle='#273425';
  ctx.lineWidth=4.5;
  ctx.stroke(route);
  ctx.strokeStyle='#ffe3a4';
  ctx.lineWidth=2.1;
  ctx.setLineDash([4,5]);
  ctx.stroke(route);
  ctx.restore();
};
