# Where did the floodwaters upstream of Zhenlong Township come from?

**Zhiting Cai · GEOG 458 Final Project**

[Open the interactive project](https://yuanbocai-hub.github.io/geog458-labs/final-project/)

## Intention and audience

After Typhoon Maysak made landfall on Hainan in July 2026, heavy rain fell in the mountains around Hengzhou and Guigang, Guangxi. During the flood, I worked with a disaster response platform and collected reservoir water-level records, timelines of dam incidents, rainfall and flow data, and government notices. Those records gave me a starting point for a forensic reconstruction of the flood.

I wanted to see where runoff from the rain could go. Which slopes drain toward Zhenlong Township? Where do the tributaries meet, and which reservoirs do they feed? The regional map shows Liulan, Yunbiao and Gandao together. Following the rivers also shows how places in different administrative areas can share the same drainage system.

Rainfall depth, reservoir inflow and reservoir water level each describe a different part of the flood. Estimating river discharge from water level requires a stage–discharge rating curve for the gauging site, and the records I had did not support a reliable estimate of how much water reached Liulan at each hour. I used the maps and river profile to show where rain fell and where runoff could travel. On the timeline, readers can compare hourly rainfall with reported reservoir levels and accounts of what people saw as the water rose. I labelled the inflow estimates separately.

I wrote for people who follow disaster coverage, including prospective volunteers with disaster response NGOs or platforms and researchers studying the event. Readers can start with the terrain overview and use the links above the map to find the evidence for a particular stage of the flood. I kept place names in English and Chinese so readers could recognise them on the map and look them up in local reports.

## Design sketch

```text
Overview             Event introduction alongside a terrain map
                          ↓
Evidence navigation  Typhoon → Rainfall → Hillslope runoff → Channel convergence
                               → Reservoir inflow → Inflow > Outflow → Dam failure
                          ↓
Regional exploration Map + daily date slider  |  Catchment statistics and comparison
                          ↓
River profile        Confluences → Zhenlong Township → Liulan inlet
                          ↓
Liulan detail        Two hourly rain maps above a shared timeline
                     Rainfall → reported levels → dam events → estimated storage
```

On the regional map, choose a date and click a catchment or reservoir. The outline and statistics change while the map stays in place. Use **Fit river basin** when you want to see the full divide and the river it drains to. Teal marks the upstream area. Pale gold shows the additional land that drains to the downstream section in a comparison. A diamond marks a reported breach and a triangle marks overtopping. Rings mark other reported distress, and squares mark reference reservoirs.

The river profile puts each confluence on the descent from the headwater to the Liulan inlet. At Liulan, the two maps compare consecutive hours, and the chart below uses the same Beijing-time axis for rainfall, water levels and dam events. Select a timeline event to read its source. [Regional map](https://yuanbocai-hub.github.io/geog458-labs/final-project/#rain) · [Liulan timeline](https://yuanbocai-hub.github.io/geog458-labs/final-project/#hours)

## Data and workflow

The basemap uses Sentinel-2 imagery. I used the 30 m Copernicus GLO-30 elevation grid to draw the divides and river profile. After filling depressions in the grid, I used D8 routing, which sends flow from each cell to one of its eight neighbours. OpenStreetMap river centre lines helped guide the model across flatter reaches, and HydroRIVERS gave me a way to check how the regional river network connects. I followed the Zhenlong River downstream to the Yu River so the map could show both the smaller catchments and where the receiving basin ends. [Data and methods](https://yuanbocai-hub.github.io/geog458-labs/final-project/#data-sources)

The daily rainfall and rainstorm extent rasters came from FRMM-EarthPrinter-WHEWS and cover 1 to 8 July. Their native pixel spacing is 0.002778°, about 285 m east to west and 308 m north to south at Zhenlong Mountain. I used nearest-neighbour resampling to bring them onto the DEM grid and averaged the valid land cells in each catchment. I multiplied each depth by its cell area and added those amounts to estimate the volume of rain that fell. The Mapbox view uses Web Mercator, keeps the displayed rain classes and leaves gaps outside source coverage. When two mapped catchments overlap, a click selects the smaller one.

For the hourly comparison, I matched relief in China Meteorological Data Service screenshots to the shaded DEM and used separate terrain patches to check the fit. I read the rainfall depths at 29 printed locations. Each 30 m land cell took its nearest reading. To get the hourly mean, I multiplied every readable depth by the area it represented and divided the total by the area with readings. I used the 30 m grid to count area. The rainfall readings themselves are several kilometres apart. From 05:00 to 06:00 on 6 July, they covered all 198.77 km² of land in the modelled Liulan catchment and gave a mean of 59.8 mm. The dots on the hourly maps let readers inspect the series at individual locations.

The timeline places rainfall next to news reports, accounts from reservoir staff and the satellite-response chronology. At 02:30 on 6 July, the reported level was 111.20 m. Staff described difficulty opening the spillway gates around the scheduled 06:00 opening. The reconstruction records two breaches at 10:20. I labelled peak inflow as a proxy and the change in storage as a provisional estimate. [Liulan event evidence](https://yuanbocai-hub.github.io/geog458-labs/final-project/#failure-evidence)

## Reflection and unresolved issues

I sampled 29 locations inside and around Liulan’s catchment, giving me about 30 readings per hour when all the labels were legible. The maps used hexagonal interpolation and drew on rain-gauge observations. CMA also documents radar-derived rainfall as an input to multisource analysis. I could not verify the radar contribution to these particular screenshots. [CMA documentation on multisource analysis](https://k.data.cma.cn/mekb/?id=42665&r=site%2Farticle)

To get the mean, I assigned each 30 m land cell its nearest reading, multiplied each reading by its assigned area inside the divide, then divided by the total area with readable values. The weights change when I use a smaller tributary catchment. A reading can represent a large part of one tributary and only a sliver of another. The weights express how much land each reading stands for. They cannot capture rainfall variations between the sampled locations.

From 11:00 to 12:00, one unreadable value accounted for 16,743 of 220,859 land cells. I excluded those cells and reported 92.4% coverage. I left two other hours blank because the screenshots were inconsistent. I checked image alignment, coverage and alternative interpolation methods. The daily totals still come out lower than the roughly 401 mm from ten fully covered hours. The daily scale factor and accumulation window need confirmation.

Next I want to learn how to use discharge records to estimate river stage at a particular cross-section. I would start with a locally calibrated stage–discharge (H–Q) relation and check the estimates against gauge readings or surveyed flood marks. The loss of the Zhenlong station signal limits that check for this event. [USGS streamgaging methods](https://www.usgs.gov/mission-areas/water-resources/science/streamgaging-basics)
