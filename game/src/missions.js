// Six mail sorties over the Sundara archipelago. Each one changes the light,
// the weather, the wind, the fuel in the tanks and the shape of the route:
// rings first, one parcel drop in the middle, then a runway landing to finish.
export const MISSIONS = [
  {
    id: 1, name: "First Post at Sunset", route: "Kala Bay → Palm Cay",
    brief: "Thread 6 golden rings, drop the parcel on the raft, land into the sun.",
    sky: "sunset", weather: "clear", wind: 4, fuel: 100, par: 150,
    rings: [[0, -1500, 420], [520, -2300, 520], [1180, -3100, 610],
            [760, -3950, 540], [60, -4700, 470], [-620, -5400, 560]],
    drop: [-980, -6100], runway: [-1250, -7000, 0],
  },
  {
    id: 2, name: "Harbour Lights", route: "Port Sinta → Lantern Reef",
    brief: "A night run over the lit harbour: 7 rings, low fuel, mind the cranes.",
    sky: "night", weather: "clear", wind: 7, fuel: 82, par: 175,
    rings: [[-420, -1400, 380], [-1050, -2200, 470], [-760, -3150, 650],
            [120, -3900, 720], [980, -4600, 590], [1420, -5450, 480],
            [900, -6300, 420]],
    drop: [520, -6900], runway: [240, -7800, 0.12],
  },
  {
    id: 3, name: "Rain over the Rice Steps", route: "Terrace Field → Mistral Town",
    brief: "Rain squalls and a crosswind. 7 rings above the flooded terraces.",
    sky: "storm", weather: "rain", wind: 13, fuel: 90, par: 185,
    rings: [[640, -1350, 450], [1320, -2150, 560], [980, -3050, 760],
            [180, -3750, 860], [-720, -4450, 700], [-1240, -5300, 560],
            [-760, -6200, 460]],
    drop: [-420, -6850], runway: [-180, -7750, -0.08],
  },
  {
    id: 4, name: "Dawn Volcano Circuit", route: "Ash Strip → Cinder Peak",
    brief: "Climb the volcano flank at dawn: 8 high rings and a thin-air drop.",
    sky: "dawn", weather: "clear", wind: 9, fuel: 96, par: 205,
    rings: [[0, -1300, 520], [-780, -2100, 760], [-1420, -3000, 1010],
            [-980, -3950, 1240], [-120, -4700, 1380], [820, -5400, 1180],
            [1380, -6200, 900], [980, -7050, 640]],
    drop: [620, -7650], runway: [360, -8500, 0.05],
  },
  {
    id: 5, name: "Fog Bank Ferry", route: "Gull Rock → Veil Island",
    brief: "Fog swallows the coast. Fly the compass: 8 rings, chart open, lights on.",
    sky: "fog", weather: "fog", wind: 6, fuel: 88, par: 215,
    rings: [[520, -1450, 400], [1180, -2300, 500], [700, -3250, 640],
            [-180, -4000, 700], [-1080, -4700, 610], [-1520, -5600, 520],
            [-980, -6500, 450], [-260, -7250, 400]],
    drop: [120, -7850], runway: [420, -8700, -0.04],
  },
  {
    id: 6, name: "The Long Golden Hour", route: "Kala Bay → Far Meridian",
    brief: "The full archipelago in one tank: 9 rings, every island, one landing.",
    sky: "sunset", weather: "breeze", wind: 11, fuel: 100, par: 260,
    rings: [[-560, -1250, 430], [-1280, -2050, 580], [-820, -2950, 820],
            [160, -3650, 980], [1120, -4350, 860], [1620, -5200, 660],
            [1180, -6100, 540], [300, -6900, 470], [-560, -7650, 430]],
    drop: [-940, -8300], runway: [-1180, -9200, 0.02],
  },
];
export const TOTAL_RINGS = MISSIONS.reduce((sum, m) => sum + m.rings.length, 0);
export const missionById = (id) => MISSIONS.find((m) => m.id === id) || MISSIONS[0];
