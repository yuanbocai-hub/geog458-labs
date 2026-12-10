(() => {
  // Corners are clockwise from the upper-left of the common Web Mercator raster extent.
  const geography = {
  "coords": [
    [
      108.71307268,
      23.58995791
    ],
    [
      109.7439211,
      23.58995791
    ],
    [
      109.7439211,
      22.70639362
    ],
    [
      108.71307268,
      22.70639362
    ]
  ],
  "focus": [
    [
      109.09029843,
      22.88500625
    ],
    [
      109.37362842,
      23.15312377
    ]
  ],
  "sites": [
    {
      "name": "Zhenlong Township",
      "coord": [
        109.23002211,
        23.01137967
      ]
    },
    {
      "name": "Liulan",
      "coord": [
        109.24169254,
        22.96897617
      ]
    },
    {
      "name": "Yunbiao",
      "coord": [
        109.32253988,
        22.96118282
      ]
    },
    {
      "name": "Gandao",
      "coord": [
        109.32708965,
        23.0430495
      ]
    }
  ]
};
  const viewer = document.querySelector('#raster-viewer');
  const dateSelect = document.querySelector('#raster-date');
  const fit = document.querySelector('#raster-fit');
  const status = document.querySelector('#raster-status');
  const host = document.querySelector('#raster-mapbox');
  const days = [...document.querySelectorAll('#rain-dates [data-day]')];
  const base = new URL('.', document.currentScript.src);
  const sdk = 'https://api.mapbox.com/mapbox-gl-js/v3.36.0/mapbox-gl';
  const rainURL = index => new URL('day-' + index + '.png', base).href;
  let rasterMap;
  let starting = false;
  let loaded = false;
  let requestedDate;
  let rasterFailed = false;

  const corners = geography.coords;
  const bounds = [corners[3], corners[1]];
  const currentIndex = () => Number(document.querySelector('#day').value);

  for (const button of days) {
    dateSelect.add(new Option(button.getAttribute('aria-label'), button.dataset.day));
  }
  dateSelect.value = String(currentIndex());

  const legend = document.querySelector('#raster-legend');
  const legendTitle = document.createElement('span');
  legendTitle.textContent = 'Daily rainfall (mm)';
  const classes = document.createElement('div');
  classes.className = 'raster-ramp';
  for (const entry of document.querySelectorAll('#ramp > li')) {
    const label = document.createElement('span');
    label.append(entry.querySelector('i').cloneNode(), entry.textContent.trim());
    classes.append(label);
  }
  legend.append(legendTitle, classes);

  function loadSDK() {
    if (window.mapboxgl) return Promise.resolve();
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = sdk + '.css';
    document.head.append(stylesheet);
    const script = document.createElement('script');
    return new Promise((resolve, reject) => {
      script.addEventListener('load', resolve, {once:true});
      script.addEventListener('error', () => {
        script.remove();
        stylesheet.remove();
        reject(new Error('Mapbox GL JS could not be downloaded.'));
      }, {once:true});
      script.src = sdk + '.js';
      document.head.append(script);
    });
  }

  function selectRaster(index) {
    dateSelect.value = String(index);
    if (!viewer.open || !loaded || (requestedDate === index && !rasterFailed)) return;
    requestedDate = index;
    rasterFailed = false;
    status.textContent = 'Loading rainfall for ' + days[index].getAttribute('aria-label') + '…';
    rasterMap.getSource('daily-rainfall').updateImage({url: rainURL(index)});
  }

  async function showRaster() {
    if (!viewer.open) return;
    if (rasterMap) {
      rasterMap.resize();
      if (loaded) selectRaster(currentIndex());
      return;
    }
    if (starting) return;
    starting = true;
    status.textContent = 'Loading Mapbox GL JS…';
    try {
      await loadSDK();
      if (!viewer.open) return;
      if (!window.mapboxgl.supported()) throw new Error('WebGL is unavailable in this browser.');
      requestedDate = currentIndex();
      rasterMap = new window.mapboxgl.Map({
        container: host,
        accessToken: 'pk.eyJ1IjoiZG91ZG91MDEyODE5IiwiYSI6ImNtdjdvZDN3ZzA5a3AyenEwZTV4ZnBwYnIifQ.pCGIuHdjcxeJ9ZO5WaiEWw',
        projection: 'mercator',
        bounds: geography.focus,
        fitBoundsOptions: {padding: 28, maxZoom: 12, duration: 0},
        maxZoom: 14,
        minZoom: 7,
        renderWorldCopies: false,
        scrollZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        locale: {'ScaleControl.Kilometers':'km','ScaleControl.Meters':'m'},
        style: {
          version: 8,
          sources: {
            terrain: {type:'image', url:new URL('terrain.webp', base).href, coordinates:corners},
            'daily-rainfall': {type:'image', url:rainURL(requestedDate), coordinates:corners}
          },
          layers: [
            {id:'background', type:'background', paint:{'background-color':'#e4eae2'}},
            {id:'terrain', type:'raster', source:'terrain'},
            {id:'daily-rainfall', type:'raster', source:'daily-rainfall',
              paint:{'raster-resampling':'nearest','raster-fade-duration':0}}
          ]
        }
      });
      rasterMap.touchZoomRotate.disableRotation();
      rasterMap.addControl(new window.mapboxgl.NavigationControl({showCompass:false}), 'top-right');
      rasterMap.addControl(new window.mapboxgl.ScaleControl({unit:'metric'}), 'bottom-left');
      for (const site of geography.sites) {
        const element = document.createElement('span');
        element.className = 'raster-site';
        const label = document.createElement('span');
        label.textContent = site.name;
        element.append(label);
        new window.mapboxgl.Marker({element, anchor:'left'}).setLngLat(site.coord).addTo(rasterMap);
      }
      const placeLabels = () => host.classList.toggle('raster-wide', rasterMap.getZoom() < 9.6);
      rasterMap.on('zoom', placeLabels);
      placeLabels();
      rasterMap.on('idle', () => {
        if (rasterMap.isSourceLoaded('daily-rainfall') && !rasterFailed) {
          status.textContent = 'Showing rainfall for ' + days[requestedDate].getAttribute('aria-label') + '.';
        }
      });
      rasterMap.on('error', event => {
        if (!event.sourceId || ['terrain','daily-rainfall'].includes(event.sourceId)) {
          rasterFailed = true;
          status.textContent = 'The raster view could not load. The regional map above shows the same rainfall series.';
        }
      });
      rasterMap.once('load', () => {
        loaded = true;
        fit.disabled = false;
        selectRaster(currentIndex());
      });
    } catch (error) {
      status.textContent = error.message + ' The regional map above shows the same rainfall series.';
    } finally {
      starting = false;
    }
  }
  fit.addEventListener('click', () => rasterMap.fitBounds(bounds, {padding:18, duration:0}));
  viewer.addEventListener('toggle', showRaster);
  dateSelect.addEventListener('change', () => days[Number(dateSelect.value)].click());
  document.addEventListener('zhenlong:rain-date', event => selectRaster(event.detail.index));
})();
