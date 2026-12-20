import * as T from 'three';
import { type North, wonNorth } from '../core/north';
import { bake, box, glow, group, rock, rod, taper } from './geometry';
import { homestead, pavilion } from './kingdomBuildings';
import { traveler } from './kingdomPeople';
import { reveal } from './kromFortress';
import { randomSequence } from './scenery';

type Tick = (t: number) => void;
type Build = (p: T.Group) => Tick | void;
type Place = (x: number, z: number, build: Build, width?: number, show?: () => boolean) => void;

const { sin, cos, PI } = Math;
const iron = '#303044',
  gold = '#efb258',
  stone = '#606782',
  ash = '#41364b',
  oak = '#733f35',
  pine = '#bb7043';
const red = '#983440',
  teal = '#15776f',
  blue = '#304883',
  linen = '#ffdaa0',
  brass = '#a86b40';
const sides = [-1, 1];
const hues = ['#65f6aa', '#ff7031', '#72deff', '#ce91ff'];

function plume(p: T.Group, x: number, y: number, z: number, color: string, size: number) {
  const motes = Array.from({ length: 7 }, () => {
    const m = group(p);
    rock(m, color, 0, 0, 0, 0.68, 0.85, 0.67);
    bake(m);
    return m;
  });
  return (time: number) =>
    motes.forEach((m, i) => {
      const u = (time * 0.38 + i / motes.length) % 1;
      m.position.set(x + u * 1.35 + 0.3 * sin(7 * u + i), y + 3.8 * u, z + 0.37 * cos(i));
      m.scale.setScalar(size * sin(PI * u));
      m.rotation.y = time * 1.7 + i;
    });
}

function beacon(p: T.Group, x: number, y: number, z: number, color: string) {
  const bowl = group(p, x, y, z);
  taper(bowl, iron, 0, 0.51, 0, 0.68, 0.34, 1.43);
  taper(bowl, brass, 0, 1.28, 0, 0.39, 0.69, 0.36);
  taper(bowl, gold, 0, 1.51, 0, 0.75, 0.73, 0.11);
  const fire = group(bowl, 0, 1.55);
  for (const s of [-1, 0, 1]) {
    rock(fire, '!' + color, 0.26 * s, 0.33, 0, 0.29, s ? 0.73 : 1.04, 0.43, true).rotation.z = s * 0.35;
  }
  rock(fire, '!#fff9b8', 0, 0.23, 0.26, 0.33, 0.62, 0.34, true);
  const aura = glow(fire, color, 0, 0.52, 0.52, 3.8);
  bake(fire);
  return (t: number) => {
    const wave = sin(t * 5 + x) + 0.52 * cos(t * 9 + z);
    fire.scale.y = 0.94 + 0.15 * wave;
    fire.rotation.z = 0.12 * wave;
    aura.material.opacity = 0.75 + 0.14 * wave;
  };
}

function wheel(p: T.Group, x: number, y: number, z: number, r: number, machine = false) {
  const g = group(p, x, y, z);
  g.scale.setScalar(r);
  for (let i = 0; i < 16; i++) {
    const ray = group(g);
    ray.rotation.z = (i * PI) / 8;
    box(ray, machine ? brass : iron, 0, 0.95, 0, 0.41, 0.16, 0.29);
    if (machine) box(ray, pine, 0, 1.12, 0, 0.2, 0.26, 0.31);
    if (i % 2 === 0) box(ray, machine ? gold : pine, 0, 0.52, 0, 0.09, 0.98, 0.12);
  }
  taper(g, iron, 0, 0, 0, 0.3, 0.3, 0.44).rotation.x = PI / 2;
  taper(g, gold, 0, 0, 0.25, 0.19, 0.19, 0.16).rotation.x = PI / 2;
  bake(g);
  return g;
}

function crate(p: T.Group, x: number, y: number, z: number) {
  const g = group(p, x, y, z);
  box(g, pine, 0, 0.49, 0, 1.14, 1.03, 1.05);
  for (const s of sides) {
    box(g, oak, s * 0.45, 0.49, 0, 0.14, 1.13, 1.16);
    box(g, oak, 0, 0.49 + s * 0.43, 0.54, 1.05, 0.14, 0.08);
  }
  box(g, brass, 0, 0.5, 0.57, 0.15, 1.15, 0.06).rotation.z = 0.78;
}

function cart(p: T.Group, wreck = false) {
  const carriage = group(p);
  carriage.rotation.y = 0.35;
  carriage.rotation.z = wreck ? -0.27 : 0;
  box(carriage, oak, 0, 0.8, 0, 3.66, 0.47, 1.9);
  for (const s of sides) {
    for (let i = 0; i < 2; i++) box(carriage, pine, 0, 1.11 + i * 0.32, s * 0.91, 3.45, 0.29, 0.12);
    for (const x of [-1.32, 1.32]) {
      if (wreck && x > 0 && s > 0) continue;
      wheel(carriage, x, 0.71, 1.08 * s, 0.79);
    }
    rod(carriage, oak, [1.66, 0.79, s * 0.64], [3.62, 0.31, s * 0.5], 0.1);
  }
  if (wreck) {
    wheel(p, 2.1, 0.19, 1.76, 0.81).rotation.x = 1.44;
    crate(carriage, -0.73, 0.91, 0);
    crate(p, -1.7, 0, 2.04);
    box(p, red, 0.61, 0.09, 1.61, 1.74, 0.07, 1.3).rotation.y = 0.43;
  } else {
    for (let j = 0; j < 9; j++) {
      const section = group(carriage, 0, 1.53);
      section.rotation.x = ((j - 4) * PI) / 9;
      box(section, linen, 0, 1.02, 0, 3.53, 0.1, 0.38);
      for (const x of [-1.48, 1.48]) box(section, teal, x, 1.03, 0, 0.3, 0.19, 0.42);
    }
  }
}

function warehouse(p: T.Group) {
  for (const s of sides) {
    box(p, oak, s * 2.39, 1.63, 0, 0.31, 3.39, 3.79);
    box(p, oak, 0, 1.65, s * 1.74, 4.92, 3.25, 0.25);
    box(p, pine, s * 0.86, 1.24, 1.92, 1.62, 2.55, 0.18);
    box(p, oak, s * 0.86, 1.23, 2.05, 0.19, 2.57, 0.14).rotation.z = -s * 0.59;
    const roof = group(p, s * 1.31, 3.97, 0);
    roof.rotation.z = -s * 0.53;
    box(roof, ash, 0, 0, 0, 3.36, 0.24, 4.63);
    for (let i = -2; i <= 2; i++)
      box(roof, i % 2 ? red : '#bd5334', i * 0.66, 0.14, 0, 0.72, 0.21, 4.71).rotation.z = s * 0.12;
  }
  box(p, oak, 0, 3.18, 0, 2.51, 2.51, 3.64).rotation.z = PI / 4;
  rock(p, '!#ffcd72', 0, 3.84, 1.84, 0.36, 0.36, 0.14, true);
  crate(p, -1.94, 0, 2.17);
  crate(p, -1.65, 1.03, 2.18);
  crate(p, -0.42, 0, 2.68);
}

function orrery(p: T.Group, y: number, r: number) {
  const globe = group(p, 0, y);
  globe.scale.setScalar(r);
  const rings = [0, 1, 2].map((i) => {
    const ring = group(globe);
    ring.rotation.x = i * 0.66;
    for (let j = 0; j < 24; j++) {
      const a = group(ring);
      a.rotation.z = (j * PI) / 12;
      box(a, i === 1 ? gold : brass, 0, 1.02 + i * 0.24, 0, 0.28 + 0.066 * i, 0.052, 0.059);
    }
    rock(ring, i === 1 ? '!#62f9ff' : linen, 0, 1.02 + i * 0.24, 0, 0.16, 0.16, 0.16);
    bake(ring);
    return ring;
  });
  rock(globe, '!#6cf1ff', 0, 0, 0, 0.44, 0.61, 0.44, true);
  const glint = glow(globe, '#53e4ff', 0, 0, 0.33, 2.22, 0.84);
  return (t: number) => {
    rings.forEach((ring, i) => {
      ring.rotation.y = t * (0.39 + 0.29 * i) + i;
      ring.rotation.z = t * (0.35 + 0.18 * i);
    });
    glint.material.opacity = 0.74 + 0.19 * sin(t * 2.4);
  };
}

function workshop(p: T.Group) {
  taper(p, ash, 0, 1.4, 0, 2, 1.43, 4.26, 9);
  taper(p, iron, 0, 3.76, 0, 1.63, 0.88, 1.62, 9);
  taper(p, ash, 0, 5.51, 0, 0.89, 0.73, 2.32, 9);
  for (const [y, r] of [
    [0.5, 2.09],
    [3, 1.99],
    [4.66, 1.12],
    [6.71, 0.98],
  ])
    taper(p, brass, 0, y, 0, r, r, 0.25, 9);
  box(p, iron, 0, 1.49, 1.73, 2, 2.36, 0.56);
  box(p, '!#ff711d', 0, 1.41, 2.02, 1.72, 1.93, 0.11);
  for (let i = -2; i <= 2; i++) box(p, iron, 0.34 * i, 1.39, 2.12, 0.1, 2.24, 0.11);
  const ember = glow(p, '#ff7328', 0, 1.44, 2.26, 5);
  for (const s of sides) {
    rod(p, brass, [s * 0.85, 4.72, 0], [s * 2.18, 4.72, 0], 0.22);
    rod(p, brass, [s * 2.13, 4.78, 0], [s * 2.13, 0, 0], 0.24);
    for (let i = 0; i < 4; i++) taper(p, iron, s * 2.13, 0.77 + i * 1.15, 0, 0.34, 0.34, 0.19, 8);
  }
  const main = wheel(p, -2.16, 1.82, 0.88, 1.36, true);
  const small = wheel(p, -3.69, 0.75, 0.88, 0.62, true);
  const smoke = plume(p, 0, 6.49, 0, '#908a89', 0.88);
  return (t: number) => {
    main.rotation.z = t * 0.62;
    small.rotation.z = -t * 1.36;
    ember.material.opacity = 0.68 + 0.19 * sin(4 * t);
    smoke(t);
  };
}

function citizen(role: Parameters<typeof traveler>[1], face: number, route = 0): Build {
  return (p) => {
    const actor = group(p);
    actor.scale.setScalar(0.9);
    const animate = traveler(actor, role, 'stage');
    const walk = p.position.z;
    return (t) => {
      const phase = t * 0.6 + walk;
      const speed = route ? cos(phase) : 0;
      actor.position.x = route * sin(phase);
      actor.rotation.y = face + (route ? Math.atan(8 * speed) : 0.27 * cos(phase));
      animate(t + walk, Math.abs(speed) * 0.85, { reach: route ? 0 : Math.max(0, sin(phase)) ** 3 * 0.62 });
    };
  };
}

function garden(p: T.Group) {
  const rand = randomSequence(94);
  for (const s of sides) {
    box(p, stone, 0, 0.24, 0.53 * s, 3.8, 0.51, 0.12);
    box(p, stone, 1.88 * s, 0.24, 0, 0.14, 0.51, 1.16);
  }
  for (let i = 0; i < 42; i++) {
    const x = (rand() - 0.5) * 3.56,
      z = rand() - 0.5;
    rock(p, i % 2 ? '#246858' : '#3e8847', x, 0.51, z, 0.44, 0.19 + rand() * 0.31, 0.4);
    if (i % 3 === 0) rock(p, i % 2 ? '#fabe4b' : '#ff8569', x, 0.96, z, 0.17, 0.13, 0.17);
  }
}

function fortLife(n: North, place: Place) {
  const built = (level: number) => () => n.upgrades >= level;
  const engineer = wonNorth(n, 'engineer'),
    mage = wonNorth(n, 'mage');
  place(79, 26, warehouse, 3.1, built(1));
  place(
    79,
    26,
    (p) => {
      crate(p, 0, 0, 1.2);
      crate(p, -0.3, 1, 1.19);
      crate(p, 1.47, 0, 1.44);
    },
    0,
    () => !n.upgrades,
  );
  place(79, 38, (p) => cart(p), 2.6, built(2));
  place(
    78.7,
    33,
    (p) => {
      for (const s of sides) box(p, oak, s * 2.7, 1.47, 0, 0.25, 3.07, 0.27);
      for (let i = -5; i <= 5; i++)
        box(p, i % 2 ? '#b84033' : linen, i * 0.56, 3, 0, 0.55, 0.13, 2.77).rotation.x = 0.29;
      for (let i = -2; i <= 2; i++) crate(p, i * 1.14, 0, 0.2);
    },
    3,
    built(2),
  );
  place(
    121,
    29,
    (p) => {
      p.rotation.y = -0.31;
      const glowUp = homestead(p);
      const dome = group(p, 2, 0, -1.34);
      taper(dome, stone, 0, 2.5, 0, 1.43, 1.15, 5.1);
      taper(dome, gold, 0, 5, 0, 1.33, 1.33, 0.24);
      taper(dome, blue, 0, 6.42, 0, 1.62, 0, 2.76);
      rock(dome, gold, 0, 7.99, 0, 0.21, 0.56, 0.21, true);
      for (let i = 0; i < 7; i++) {
        const window = group(dome);
        window.rotation.y = (i * PI * 2) / 7;
        box(window, '!#ffe087', 0, 4.16, 1.18, 0.34, 1.03, 0.17);
      }
      return glowUp;
    },
    4,
    built(3),
  );
  place(
    123,
    27,
    (p) => {
      crate(p, 0, 0, 0);
      crate(p, -1.72, 0, 0.8);
    },
    0,
    () => n.upgrades < 3,
  );
  place(84, 26, citizen('merchant', 0.45), 0, built(1));
  place(86, 41, citizen('villager', 0, 2.9), 0, built(2));
  place(116, 35, citizen('commander', -0.69), 0, built(3));
  place(100, 44, citizen('soldier', 0, 6.37));
  place(93, 27, citizen('villager', 0, 2.57));
  place(107, 26, citizen('soldier', -0.76));
  for (const s of sides) {
    place(100 + s * 8, 39, garden);
    place(100 + s * 20.8, 43, garden);
    place(100 + s * 6.7, 31, (p) => beacon(p, 0, 0, 0, '#ff9947'));
    place(100 + s * 22.4, 22, (p) => beacon(p, 0, 0, 0, '#ff9947'));
  }
  if (engineer) {
    place(110.3, 27, citizen('engineer', 1.14));
    place(
      120,
      39,
      (p) => {
        p.scale.setScalar(0.74);
        return workshop(p);
      },
      3.3,
    );
    place(115.84, 28, (p) => {
      const rim = wheel(p, 0, 1.02, 0, 0.87, true);
      box(p, oak, 0, 0.52, -0.22, 0.33, 1.23, 0.51);
      return (t) => {
        rim.rotation.z = t * 0.75;
      };
    });
  }
  if (mage) {
    place(110.68, 34.84, citizen('commander', 0.94));
    place(113, 35, (p) => {
      taper(p, stone, 0, 0.58, 0, 0.81, 0.39, 1.19);
      taper(p, gold, 0, 1.19, 0, 0.68, 0.68, 0.14);
      return orrery(p, 2.42, 0.97);
    });
  }
  hues.forEach((hue, i) => {
    const a = PI * 0.5 * i + 0.25 * PI;
    place(100 + 4.89 * sin(a), 35.16 + 4.89 * cos(a), (p) => {
      taper(p, iron, 0, 0.11, 0, 0.54, 0.49, 0.25);
      taper(p, gold, 0, 0.22, 0, 0.54, 0.54, 0.08);
      if (!wonNorth(n, 'front' + (i + 1) + '_5')) {
        rock(p, stone, 0, 0.37, 0, 0.33, 0.23, 0.33, true);
        return;
      }
      const gem = group(p);
      rock(gem, '!' + hue, 0, 0, 0, 0.38, 0.8, 0.39, true);
      glow(gem, hue, 0, 0, 0, 2.67, 0.67);
      bake(gem);
      return (t) => {
        gem.position.y = 1.44 + 0.18 * sin(2 * t + i);
        gem.rotation.y = t;
      };
    });
  });
}

function ruinedMill(p: T.Group) {
  taper(p, '#ad7558', 0, 2.13, 0, 2.29, 1.54, 5.59);
  for (const h of [0.31, 4.73]) taper(p, oak, 0, h, 0, 2.28, 2.28, 0.32);
  taper(p, ash, 0, 5.92, 0, 2.33, 0, 2.24);
  box(p, iron, 0, 1.17, 2, 1.23, 2.35, 0.27);
  const shaft = group(p, 0.04, 4.32, 2.18);
  for (let i = 0; i < 4; i++) {
    const arm = group(shaft);
    arm.rotation.z = PI * 0.5 * i;
    box(arm, oak, 0, 2, 0, 0.19, 4.41, 0.2);
    const n = i === 1 ? 2 : 5;
    for (let j = 0; j < n; j++)
      box(arm, i === 1 || j === 4 ? ash : linen, 0.49, 1.32 + j * 0.61, 0, 1.05, 0.56, 0.11);
  }
  taper(shaft, gold, 0, 0, 0.11, 0.44, 0.44, 0.63).rotation.x = PI / 2;
  bake(shaft);
  const smoke = plume(p, -1, 5.77, 0, '#746267', 1.29);
  return (t: number) => {
    shaft.rotation.z = 0.47 + 0.12 * sin(2.48 * t);
    smoke(t);
  };
}

function pursuit(place: Place) {
  place(34, 145, (p) => {
    crate(p, 0.7, 0, 0);
    crate(p, 2, 0, 0.19);
    crate(p, 1.29, 1, 0.1);
  });
  place(
    38,
    130,
    (p) => {
      cart(p, true);
      return plume(p, -0.44, 1.46, 0, '#676065', 0.71);
    },
    2.4,
  );
  place(57, 124, (p) => cart(p, true), 2.4);
  place(
    65,
    115,
    (p) => {
      for (const x of sides)
        for (const z of sides) rod(p, oak, [x * 1.89, -1, z * 1.92], [x * 1.48, 5.2, z * 1.5], 0.26);
      for (const s of sides) {
        box(p, oak, 0, 4.49, s * 1.65, 4.01, 0.22, 0.21);
        rod(p, pine, [s * 1.73, 0, 1.86], [-s * 1.55, 3.82, 1.66], 0.18);
      }
      box(p, pine, 0, 3.71, 0, 4.5, 0.42, 4.5);
      taper(p, red, 0, 6.23, 0, 3.73, 0.02, 2.38, 4).rotation.y = PI / 4;
      return beacon(p, 0, 3.71, 2.44, '#ff983e');
    },
    2.93,
  );
  place(93, 105, ruinedMill, 3.36);
  place(
    115,
    94,
    (p) => {
      p.rotation.y = -0.83;
      for (const x of [-2, 0, 2]) {
        for (const s of sides) rod(p, oak, [x, -0.1, s * 1.35], [x, 1.81, -s * 1.05], 0.18);
      }
      rod(p, pine, [-3, 0.94, 0], [3, 0.94, 0], 0.22);
      box(p, red, -1.47, 1.15, 0.42, 1.23, 0.1, 1.28).rotation.x = 0.7;
    },
    2.7,
  );
  place(129, 108, (p) => {
    cart(p, true);
    return beacon(p, 0.51, 0, 1.12, '#fc5423');
  });
  place(94, 79, pavilion, 2.7);
  place(90, 81, (p) => {
    crate(p, 1, 0, 0);
    crate(p, -0.2, 0, 0);
    return beacon(p, 0, 0, 2, '#ff8738');
  });
  for (const [x, z] of [
    [30, 136],
    [53, 132],
    [76, 115],
    [107, 114],
    [107, 91],
  ])
    place(x, z, (p) => {
      rod(p, oak, [0, -0.7, 0], [0.9, 3.61, 0], 0.094);
      box(p, red, 1.39, 3, 0, 1.39, 1, 0.11).rotation.z = -0.31;
      rock(p, gold, 1.29, 3, 0.1, 0.19, 0.41, 0.13, true);
      for (const s of sides) rock(p, stone, s * 0.41, 0.24, 0, 0.52, 0.45, 0.46);
    });
}

function gate(p: T.Group) {
  for (const s of sides) {
    box(p, ash, s * 4.32, 2.38, 0, 1.9, 6.85, 2.35);
    box(p, stone, s * 4.32, 3.54, 1.03, 1.08, 6.75, 0.56);
    for (const y of [0.23, 0.96, 5.51]) box(p, brass, s * 4.32, y, 0, 2.18, 0.27, 2.91);
    rock(p, '!#61ffff', s * 4.32, 3.29, 1.42, 0.33, 1.59, 0.18, true);
    box(p, red, s * 6.12, 3.62, 0, 1.36, 5.75, 0.13);
    rod(p, gold, [s * 4.2, 6.52, 0], [s * 7.31, 6.52, 0], 0.09);
    rock(p, gold, s * 6.12, 3.92, 0.17, 0.43, 1.24, 0.16, true);
  }
  for (let i = 0; i < 17; i++) {
    const slab = group(p, 0, 5.61);
    slab.rotation.z = ((i - 8) * PI) / 17;
    box(slab, i % 2 ? stone : ash, 0, 4.32, 0, 0.8, 1.81, 2.53);
    for (const h of [3.58, 5.09]) box(slab, brass, 0, h, 1.26, h * 0.19, 0.16, 0.34);
    rock(slab, '!#91ffff', 0, 4.28, 1.31, 0.16, 0.39, 0.2, true);
  }
  const shade = glow(p, '#00ecfb', 0, 4.21, 0.66, 9, 0.5);
  return (t: number) => {
    shade.material.opacity = 0.58 + 0.16 * sin(2 * t);
  };
}

function tomb(place: Place) {
  place(100, 18, gate, 6.8);
  place(
    88,
    62,
    (p) => {
      p.scale.setScalar(0.68);
      return gate(p);
    },
    4,
  );
  for (const [x, z] of [
    [89, 84],
    [107, 84],
    [103, 49],
    [114, 69],
    [93, 35],
    [117, 45],
  ])
    place(
      x,
      z,
      (p) => {
        p.rotation.y = x < 100 ? 0.53 : -0.53;
        taper(p, stone, 0, 0.35, 0, 1.54, 1.39, 0.82);
        taper(p, brass, 0, 0.8, 0, 1.51, 1.51, 0.21);
        taper(p, ash, 0, 2.31, 0, 1.17, 0.71, 2.92, 7);
        rock(p, stone, 0, 4.28, 0, 1.07, 1.22, 1.14);
        box(p, iron, 0, 4.27, 0.99, 1.27, 0.36, 0.15);
        for (const s of sides) {
          rock(p, '!#79fff1', s * 0.34, 4.27, 1.08, 0.14, 0.18, 0.1, true);
          rock(p, stone, s * 0.9, 3.21, 0, 0.78, 0.62, 0.94);
          rod(p, stone, [s * 1.1, 3.12, 0.01], [s * 0.27, 2.72, 1.32], 0.36);
          rock(p, brass, s * 0.88, 4.92, 0, 0.28, 0.91, 0.36, true).rotation.z = -s * 0.46;
        }
        const blade = group(p, 0, 1.98, 1.23);
        rock(blade, stone, 0, -0.17, 0, 0.39, 1.21, 0.16, true);
        box(blade, gold, 0, 0.62, 0, 1.59, 0.21, 0.24);
        rod(blade, brass, [0, 0.64, 0], [0, 1.24, 0], 0.14);
        const shine = glow(p, '#56f9ec', 0, 4.31, 1.18, 2.81);
        return (t) => {
          shine.material.opacity = 0.44 + 0.24 * sin(t * 2 + z);
        };
      },
      1.94,
    );
  for (const [x, z] of [
    [85, 67],
    [91, 67],
    [97, 87],
    [103, 87],
    [94, 20],
    [106, 20],
  ])
    place(x, z, (p) => beacon(p, 0, 0, 0, '#5bfff2'));
}

function forge(place: Place) {
  place(
    107,
    84,
    (p) => {
      for (const s of sides) box(p, iron, 0, 0.05, s * 0.87, 7, 0.14, 0.12);
      for (let i = -5; i <= 5; i++) box(p, oak, 0.64 * i, -0.09, 0, 0.24, 0.31, 2.38);
      const bin = group(p);
      box(bin, iron, 0, 1.08, 0, 2.47, 0.94, 1.94);
      for (const s of sides) {
        box(bin, brass, 0, 1.41, 0.99 * s, 2.58, 0.2, 0.11);
        for (const q of sides) wheel(bin, s * 0.86, 0.52, 1.01 * q, 0.42);
      }
      for (let i = 0; i < 11; i++)
        rock(
          bin,
          i % 3 ? ash : stone,
          sin(i * 2),
          1.64 + 0.16 * sin(i * 8),
          cos(i * 4) * 0.64,
          0.52,
          0.34,
          0.44,
        );
      bake(bin);
      return (t) => {
        bin.position.x = 1.84 * sin(0.67 * t);
      };
    },
    2.4,
  );
  place(
    100,
    18,
    (p) => {
      p.scale.setScalar(1.82);
      return workshop(p);
    },
    6,
  );
  for (const [x, z] of [
    [89, 84],
    [103, 49],
    [117, 45],
  ]) {
    place(
      x,
      z,
      (p) => {
        p.rotation.y = x < 100 ? 0.42 : -0.25;
        return workshop(p);
      },
      3.78,
    );
  }
  for (const [x, z] of [
    [88, 62],
    [114, 69],
    [93, 35],
  ])
    place(
      x,
      z,
      (p) => {
        box(p, ash, 0, 0.18, 0, 4.88, 1.27, 2.83);
        for (const s of sides) {
          box(p, iron, s * 2.18, 2.47, 0, 0.54, 4.33, 0.81);
          box(p, brass, s * 2.18, 4.51, 0, 0.99, 0.43, 1.17);
        }
        box(p, iron, 0, 4.99, 0, 5.66, 0.56, 1.17);
        box(p, iron, 0, 1.14, 0, 2.46, 0.65, 1.49);
        box(p, '!#ff7728', 0, 1.48, 0, 1.54, 0.18, 0.84);
        const ram = group(p);
        box(ram, brass, 0, 1.53, 0, 0.65, 3, 0.78);
        box(ram, stone, 0, 0.31, 0, 1.81, 0.68, 1.4);
        box(ram, iron, 0, 0.66, 0, 2.06, 0.22, 1.53);
        bake(ram);
        const gear = wheel(p, -2.14, 4.93, 0.72, 0.95, true);
        const flash = glow(p, '#ff912a', 0, 1.56, 0.75, 4.22);
        return (t) => {
          const phase = (t * 0.51 + z * 0.24) % 1;
          ram.position.y = 1.54 + Math.min(phase * 1.4, (1 - phase) * 8) * 1.23;
          gear.rotation.z = t;
          flash.material.opacity = 0.21 + 0.71 * (1 - phase) ** 8;
        };
      },
      2.71,
    );
}

function observatory(place: Place) {
  for (const [x, z] of [
    [107, 84],
    [103, 49],
    [93, 35],
  ])
    place(
      x,
      z,
      (p) => {
        taper(p, stone, 0, -0.24, 0, 3.54, 3.61, 1.19, 16);
        taper(p, '#1ea2ab', 0, 0.36, 0, 3.2, 3.2, 0.17, 16);
        const axis = group(p);
        axis.rotation.z = 0.38;
        taper(axis, blue, 0, 0.92, 0, 0.81, 0.56, 2, 8);
        taper(axis, gold, 0, 1.92, 0, 0.91, 0.91, 0.18, 8);
        for (let i = 0; i < 16; i++) {
          const rim = group(p);
          rim.rotation.y = (i * PI) / 8;
          box(rim, i % 3 ? ash : brass, 0, 0.49, 3.37, 1.25, 0.33, 0.41);
          if (i % 4 === 0) rock(rim, '!#94fff4', 0, 0.79, 3.34, 0.19, 0.38, 0.19, true);
        }
        const ripple = group(p);
        for (let i = 0; i < 18; i++) {
          const ray = group(ripple);
          ray.rotation.y = (i * PI) / 9;
          box(ray, '!#8cdedd', 0, 0.47, 1 + 0.41 * (i % 4), 0.25, 0.04, 0.05);
        }
        bake(ripple);
        const animate = orrery(axis, 3.06, 1.04);
        return (t) => {
          ripple.rotation.y = 0.35 * t;
          animate(t);
        };
      },
      2.38,
    );
  place(
    100,
    18,
    (p) => {
      for (const [r, y] of [
        [5.47, 0],
        [5.16, 0.52],
        [4.92, 3.57],
        [5.03, 4.04],
      ])
        taper(p, brass, 0, y, 0, r, r, 0.41, 12);
      taper(p, blue, 0, 1.41, 0, 4.78, 4.51, 5, 12);
      for (let i = 0; i < 12; i++) {
        const pier = group(p);
        pier.rotation.y = (i * PI) / 6;
        box(pier, stone, 0, 1.61, 4.59, 0.61, 4.03, 0.86);
        rock(pier, '!#62eeff', 0, 1.91, 5.02, 0.16, 1.02, 0.16, true);
        rod(pier, gold, [0, 4, 4.73], [0, 6.71, 3.23], 0.078);
        rod(pier, gold, [0, 6.71, 3.23], [0, 7.92, 0.26], 0.078);
      }
      taper(p, teal, 0, 5.31, 0, 4.67, 3.15, 2.71, 12);
      taper(p, '#25848c', 0, 7.24, 0, 3.15, 0, 1.19, 12);
      box(p, iron, 0, 1.66, 4.95, 2.03, 3.49, 0.47);
      return orrery(p, 9, 1.31);
    },
    5.5,
  );
  for (const [x, z] of [
    [89, 84],
    [117, 45],
    [114, 69],
    [88, 62],
  ])
    place(
      x,
      z,
      (p) => {
        const lens = x !== 114;
        taper(p, blue, 0, 0.31, 0, 2.37, 2.04, 2.37);
        taper(p, gold, 0, 1.52, 0, 2.16, 2.16, 0.19);
        for (let i = 0; i < 8; i++) {
          const spoke = group(p);
          spoke.rotation.y = (i * PI) / 4;
          box(spoke, brass, 0, 0.78, 2.11, 0.16, 1.63, 0.19);
        }
        if (!lens) return orrery(p, 3.59, 1.58);
        const scope = group(p, 0, 2.81, 0);
        for (const s of sides) box(p, brass, s * 0.75, 2.11, 0, 0.21, 1.34, 0.3);
        taper(scope, blue, 0, 0, 0, 0.48, 0.8, 4, 10);
        for (const y of [-2, -0.92, 0.45, 1.98])
          taper(scope, gold, 0, y, 0, 0.76 + y * 0.08, 0.76 + y * 0.08, 0.23, 10);
        taper(scope, '!#77eaff', 0, 2.13, 0, 0.76, 0.76, 0.13);
        glow(scope, '#49c7ea', 0, 2.24, 0, 3.89, 0.72);
        bake(scope);
        return (t) => {
          scope.rotation.set(0.85 + 0.16 * sin(t * 0.4), x * 0.7 + 0.72 * sin(0.24 * t + z), 0, 'YXZ');
        };
      },
      2.49,
    );
}

function caldera(place: Place) {
  const bone = '#c5956c';
  for (const [x, z] of [
    [88, 62],
    [103, 49],
    [114, 69],
  ])
    place(x, z, (p) => {
      taper(p, iron, 0, -0.65, 0, 3.09, 2.79, 1.83, 9);
      taper(p, '!#dc4021', 0, 0.27, 0, 2.37, 2.37, 0.19, 9);
      const vent = group(p, 0, 0.36);
      for (let i = 0; i < 12; i++) {
        rock(
          p,
          ash,
          2.69 * cos((i * PI) / 6),
          0.42,
          2.69 * sin((i * PI) / 6),
          0.72,
          0.43 + 0.25 * sin(i),
          0.66,
        );
        rock(vent, i % 2 ? '!#ffB22c' : '!#ff7933', 1.14 * sin(i), 0, 1.28 * cos(i), 0.89, 0.63, 0.94);
      }
      bake(vent);
      const pulse = glow(p, '#fb5931', 0, 0.64, 0, 8);
      const cinders = plume(p, 0, 0.44, 0, '!#ff9526', 0.21);
      return (t) => {
        const u = (t * 0.63 + x) % 1;
        vent.scale.y = 0.39 + sin(PI * u) ** 19 * 2.35;
        pulse.material.opacity = 0.37 + 0.18 * vent.scale.y;
        cinders(t);
      };
    });
  place(
    100,
    18,
    (p) => {
      for (const s of sides) {
        for (let i = 0; i < 5; i++) {
          const pillar = group(p, s * (4.88 + i * 1.52), 0, -1);
          pillar.rotation.z = -s * 0.18;
          taper(pillar, i % 2 ? ash : iron, 0, 3.8 - i * 0.66, 0, 2.4, 0.95, 12.4 - i * 1.49, 6);
        }
        const brow = group(p, 2.37 * s, 8.94, 0.37);
        brow.rotation.z = 0.31 * s;
        rock(brow, ash, 0, 0, 0, 3.57, 2.38, 1.98);
        rock(brow, iron, 0, -0.17, 1.8, 1.23, 0.89, 0.55, true);
        rock(brow, '!#ff7728', 0, -0.17, 2, 1.04, 0.62, 0.48, true);
        rock(brow, iron, 0, -0.17, 2.41, 0.11, 0.44, 0.17, true);
        glow(brow, '#ff4018', 0, -0.17, 2.25, 4.23, 0.81);
        rock(brow, bone, s * 1.48, 2.81, 0, 0.91, 4.23, 0.92, true).rotation.z = -s;
        for (let i = 0; i < 4; i++) {
          const h = i === 3 ? 4.21 : 1.55 + i * 0.22;
          taper(p, bone, s * (0.63 + i * 1.15), 7.65 - h * 0.5, 1.17, 0.045, 0.55, h, 6);
        }
      }
      const heat = glow(p, '#ff5124', 0, 2.74, 0.64, 13);
      const smoke = plume(p, 0, 5.75, -0.53, '#754233', 2.11);
      return (t) => {
        smoke(t);
        heat.material.opacity = 0.58 + 0.11 * sin(t * 4);
      };
    },
    9,
  );
  for (const [x, z] of [
    [89, 84],
    [107, 84],
    [117, 45],
    [93, 35],
  ])
    place(
      x,
      z,
      (p) => {
        const s = x < 100 ? -1 : 1;
        for (let i = 0; i < 5; i++) {
          const rib = group(p, -i * 0.34, 0, (i - 2) * 1.22);
          const h = 3.36 + 1.52 * sin(i * 0.93);
          rib.rotation.z = -0.42 * s;
          taper(rib, bone, 0, h * 0.32, 0, 0.62, 0.34, h * 1.43, 7);
          const hook = group(rib, 0, h, 0);
          hook.rotation.z = s * 0.94;
          taper(hook, bone, 0, 1.31, 0, 0.42, 0.01, 2.98, 7);
          rock(rib, ash, 0, -0.11, 0, 1.61, 1.09, 1.11);
        }
        const ember = beacon(p, 1.75, 0, 2.88, '#ff5425');
        const ashCloud = plume(p, 1.75, 1.92, 2.88, '!#fa722c', 0.17);
        return (t) => {
          ember(t);
          ashCloud(t);
        };
      },
      3.84,
    );
}

export function northSettlements(scene: T.Scene, n: North, height: (x: number, z: number) => number): Tick {
  const ticks: Tick[] = [];
  const place: Place = (x, z, build, width = 0, show) => {
    const anchor = group(scene, x, height(x, z), z);
    const update = build(anchor);
    const fade = width ? reveal(anchor) : undefined;
    if (!fade) bake(anchor);
    anchor.traverse((mesh) => {
      if (mesh instanceof T.Mesh && mesh.material instanceof T.MeshStandardMaterial) mesh.castShadow = true;
    });
    ticks.push((t) => {
      anchor.visible = !show || show();
      if (!anchor.visible) return;
      const dx = Math.abs(n.position.x - x),
        dz = z - n.position.z;
      fade?.(dx < width && dz > -1.67 && dz < width * 1.42 + 3);
      if (update && dx < 61 && Math.abs(dz) < 55) update(t);
    });
  };
  switch (n.zone) {
    case 'castle':
      fortLife(n, place);
      break;
    case 'pursuit':
      pursuit(place);
      break;
    case 'crypt':
      tomb(place);
      break;
    case 'dragon':
      caldera(place);
      break;
    case 'engineer':
      forge(place);
      break;
    case 'mage':
      observatory(place);
      break;
  }
  return (t) => {
    for (const tick of ticks) tick(t);
  };
}
