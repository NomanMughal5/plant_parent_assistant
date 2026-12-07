import { dayAfter, today, type Growth, type Plant, type Task } from "./plant-data";

export interface DemoScanItem {
  id: string;
  created_at: string;
  mode: string;
  plant_id: string | null;
  result: {
    common_name: string;
    scientific_name: string;
    health: string;
    summary: string;
  };
}

export function buildDemoPlants(): Plant[] {
  const now = new Date().toISOString();
  return [
    {
      id: "demo-monstera",
      user_id: "demo",
      nickname: "Monstera Prime",
      common_name: "Monstera",
      scientific_name: "Monstera deliciosa",
      environment: "indoor",
      location: "Living Room West",
      health: "healthy",
      flowering: false,
      sunlight: "Bright indirect",
      soil_type: "Chunky aroid bark",
      pot_size: "10 in",
      drainage: true,
      last_watered: today(),
      acquired_on: dayAfter(-140),
      created_at: now,
      archived: false,
      photo_url: "/species/monstera.jpg",
      notes: "Fenestrating strongly with moss pole support.",
      care: null,
    },
    {
      id: "demo-peace-lily",
      user_id: "demo",
      nickname: "Ivory Spath",
      common_name: "Peace Lily",
      scientific_name: "Spathiphyllum wallisii",
      environment: "indoor",
      location: "Bedroom Window",
      health: "healthy",
      flowering: true,
      sunlight: "Soft filtered light",
      soil_type: "Peat & perlite",
      pot_size: "8 in",
      drainage: true,
      last_watered: dayAfter(-2),
      acquired_on: dayAfter(-95),
      created_at: now,
      archived: false,
      photo_url: "/species/peace-lily.jpg",
      notes: "Three fresh white spathes open this week.",
      care: null,
    },
    {
      id: "demo-fiddle",
      user_id: "demo",
      nickname: "Sunlit Ficus",
      common_name: "Fiddle Leaf Fig",
      scientific_name: "Ficus lyrata",
      environment: "indoor",
      location: "Studio Corner",
      health: "monitoring",
      flowering: false,
      sunlight: "Bright morning sun",
      soil_type: "Well-draining loam",
      pot_size: "12 in",
      drainage: true,
      last_watered: dayAfter(-5),
      acquired_on: dayAfter(-210),
      created_at: now,
      archived: false,
      photo_url: "/species/fiddle-leaf-fig.jpg",
      notes: "Rotate 90° weekly for balanced crown.",
      care: null,
    },
    {
      id: "demo-calathea",
      user_id: "demo",
      nickname: "Velvet Orb",
      common_name: "Calathea Orbifolia",
      scientific_name: "Goeppertia orbifolia",
      environment: "indoor",
      location: "Bath Sanctuary",
      health: "attention",
      flowering: false,
      sunlight: "Medium shade",
      soil_type: "Moist coco coir",
      pot_size: "6 in",
      drainage: true,
      last_watered: dayAfter(-3),
      acquired_on: dayAfter(-60),
      created_at: now,
      archived: false,
      photo_url: "/species/calathea.jpg",
      notes: "Slight leaf-edge crispness — mist & use filtered water.",
      care: null,
    },
    {
      id: "demo-snake",
      user_id: "demo",
      nickname: "Blade Sentinel",
      common_name: "Snake Plant",
      scientific_name: "Dracaena trifasciata",
      environment: "indoor",
      location: "Entryway Console",
      health: "healthy",
      flowering: false,
      sunlight: "Low to bright",
      soil_type: "Cactus grit mix",
      pot_size: "8 in",
      drainage: true,
      last_watered: today(),
      acquired_on: dayAfter(-300),
      created_at: now,
      archived: false,
      photo_url: "/species/snake-plant.jpg",
      notes: "Sturdy architectural spears.",
      care: null,
    },
    {
      id: "demo-aloe",
      user_id: "demo",
      nickname: "Patio Aloe",
      common_name: "Aloe Vera",
      scientific_name: "Aloe barbadensis miller",
      environment: "outdoor",
      location: "South Terrace",
      health: "healthy",
      flowering: true,
      sunlight: "Full morning sun",
      soil_type: "Sandy pumice mix",
      pot_size: "9 in",
      drainage: true,
      last_watered: dayAfter(-6),
      acquired_on: dayAfter(-180),
      created_at: now,
      archived: false,
      photo_url: "/species/aloe-vera.jpg",
      notes: "Three basal offsets thriving.",
      care: null,
    },
  ];
}

export function buildDemoTasks(): Task[] {
  const mkCompleted = (daysAgo: number, id: string, title: string, type: string, plant_id: string): Task => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const isoDate = d.toISOString().slice(0, 10);
    return {
      id,
      user_id: "demo",
      plant_id,
      title,
      type,
      priority: "medium",
      due_date: isoDate,
      recurrence_days: 7,
      completed_at: d.toISOString(),
      created_at: d.toISOString(),
    };
  };

  const pending: Task[] = [
    {
      id: "demo-task-p1",
      user_id: "demo",
      plant_id: "demo-calathea",
      title: "Check top 1\" soil moisture & mist leaves",
      type: "watering",
      priority: "high",
      due_date: today(),
      recurrence_days: 4,
      completed_at: null,
      created_at: new Date().toISOString(),
    },
    {
      id: "demo-task-p2",
      user_id: "demo",
      plant_id: "demo-fiddle",
      title: "Rotate pot 90° for even canopy light",
      type: "rotate",
      priority: "medium",
      due_date: today(),
      recurrence_days: 7,
      completed_at: null,
      created_at: new Date().toISOString(),
    },
    {
      id: "demo-task-p3",
      user_id: "demo",
      plant_id: "demo-aloe",
      title: "Inspect terrace foliage & clear dry pups",
      type: "inspect",
      priority: "low",
      due_date: dayAfter(2),
      recurrence_days: 14,
      completed_at: null,
      created_at: new Date().toISOString(),
    },
  ];

  // Completed history across the past 7 days so the Care Activity area graph & Care Score ring come alive
  const completed: Task[] = [
    mkCompleted(6, "demo-c1", "Water deeply until drainage", "watering", "demo-monstera"),
    mkCompleted(6, "demo-c2", "Wipe foliage dust", "clean", "demo-fiddle"),
    mkCompleted(5, "demo-c3", "Check bottom drainage tray", "inspect", "demo-peace-lily"),
    mkCompleted(5, "demo-c4", "Mist humidity dome", "mist", "demo-calathea"),
    mkCompleted(5, "demo-c5", "Light liquid kelp feed", "fertilize", "demo-monstera"),
    mkCompleted(4, "demo-c6", "Inspect new unfurling leaf", "inspect", "demo-monstera"),
    mkCompleted(3, "demo-c7", "Rotate studio ficus", "rotate", "demo-fiddle"),
    mkCompleted(3, "demo-c8", "Top-dress perlite layer", "soil", "demo-snake"),
    mkCompleted(3, "demo-c9", "Filtered water flush", "watering", "demo-calathea"),
    mkCompleted(2, "demo-c10", "Prune spent spathe", "prune", "demo-peace-lily"),
    mkCompleted(2, "demo-c11", "Measure apical stem", "growth", "demo-fiddle"),
    mkCompleted(1, "demo-c12", "Evening foliar mist", "mist", "demo-peace-lily"),
    mkCompleted(1, "demo-c13", "Morning terrace sun check", "inspect", "demo-aloe"),
    mkCompleted(1, "demo-c14", "Soil moisture probe check", "inspect", "demo-snake"),
    mkCompleted(0, "demo-c15", "Water Monstera root zone", "watering", "demo-monstera"),
    mkCompleted(0, "demo-c16", "Dust Snake Plant blades", "clean", "demo-snake"),
  ];

  return [...pending, ...completed];
}

export function buildDemoScans(): DemoScanItem[] {
  return [
    {
      id: "demo-scan-1",
      created_at: new Date().toISOString(),
      mode: "health",
      plant_id: "demo-monstera",
      result: {
        common_name: "Monstera deliciosa",
        scientific_name: "Monstera deliciosa",
        health: "healthy",
        summary: "Glossy fenestrated foliage; no mites or fungal lesions detected.",
      },
    },
    {
      id: "demo-scan-2",
      created_at: dayAfter(-2),
      mode: "health",
      plant_id: "demo-calathea",
      result: {
        common_name: "Calathea Orbifolia",
        scientific_name: "Goeppertia orbifolia",
        health: "attention",
        summary: "Minor tip crisping consistent with <50% indoor humidity.",
      },
    },
    {
      id: "demo-scan-3",
      created_at: dayAfter(-5),
      mode: "identify",
      plant_id: "demo-peace-lily",
      result: {
        common_name: "Peace Lily",
        scientific_name: "Spathiphyllum wallisii",
        health: "healthy",
        summary: "Active bloom cycle detected; hydration timing looks optimal.",
      },
    },
  ];
}

export function buildDemoEntries(): Growth[] {
  return [
    {
      id: "demo-g1",
      user_id: "demo",
      plant_id: "demo-monstera",
      recorded_on: today(),
      height_cm: 68,
      leaf_count: 14,
      flower_count: null,
      note: "+4 cm · 2 new fenestrated leaves",
      photo_url: null,
      created_at: new Date().toISOString(),
    },
    {
      id: "demo-g2",
      user_id: "demo",
      plant_id: "demo-fiddle",
      recorded_on: dayAfter(-2),
      height_cm: 112,
      leaf_count: 19,
      flower_count: null,
      note: "+2.5 cm · New apical bud emerging",
      photo_url: null,
      created_at: new Date().toISOString(),
    },
    {
      id: "demo-g3",
      user_id: "demo",
      plant_id: "demo-peace-lily",
      recorded_on: dayAfter(-4),
      height_cm: 41,
      leaf_count: 22,
      flower_count: 3,
      note: "Third spring spathe opened",
      photo_url: null,
      created_at: new Date().toISOString(),
    },
  ];
}
