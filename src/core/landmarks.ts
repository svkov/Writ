import { distance, obstacles, type Point } from './kingdom';

// Anchor each landmark to existing solid ground, independently of generation order.
function landmark<Id extends string>(id: Id, x: number, z: number, name: string, note: string) {
  const point = obstacles.find((p) => Math.round(p.x) === x && Math.round(p.z) === z);
  if (!point) throw new Error(`Missing landmark site: ${id}`);
  const viewpoint = { x: point.x, z: point.z + point.r + 1.5 };
  return { id, point, name, note, viewpoint };
}

export const landmarks = [
  landmark(
    'mill',
    23,
    122,
    'Ветряная мельница',
    'На каждом мешке муки мелом выведен адрес. Мельник до сих пор пишет «Королевская почта» на самом маленьком. Раньше я забирал его по пятницам.',
  ),
  landmark(
    'oak',
    87,
    132,
    'Почтовый дуб',
    'Здесь письма привязывают к нижним веткам. Кто забрал своё, оставляет на дубе красную ленту. Сегодня насчитал сорок три.',
  ),
  landmark(
    'pump',
    138,
    138,
    'Упрямая помпа',
    'Трубу прорвало у самого колеса. Помпа целый день качает одну и ту же воду. Лягушки, судя по хору, довольны.',
  ),
  landmark(
    'kiln',
    180,
    115,
    'Литейная у топей',
    'В золе нашёл крошечную ладонь из меди. На большом пальце насечка. Марта так помечала левую руку, чтобы ученик не отлил две правых.',
  ),
  landmark(
    'orrery',
    147,
    55,
    'Звёздная башня',
    'Среди медных планет заметил горошину из синего стекла. Пока ждал, когда она обойдёт солнце, отморозил оба уха.',
  ),
  landmark(
    'bell',
    171,
    35,
    'Ледяная звонница',
    'На языке колокола обрывок шерстяного шарфа. Так часовые глушили звон, когда внизу под склоном ночевал обоз.',
  ),
  landmark(
    'keel',
    48,
    62,
    'Сухая пристань',
    'На борту ещё видно имя «Чайка». Отец рассказывал, как шторм занёс её на холм. Я спорил с ним на серебряный. Придётся отдать.',
  ),
  landmark(
    'signal',
    73,
    33,
    'Зеркальная вышка',
    'На раме зеркала вырезана почтовая азбука. Три коротких вспышки означают «путь свободен». Под этой строкой нацарапано «Смотря для кого».',
  ),
];

export type LandmarkId = (typeof landmarks)[number]['id'];

export function discover(position: Point, known: readonly LandmarkId[]) {
  return landmarks.find(({ point, id }) => distance(position, point) <= point.r + 3.5 && !known.includes(id));
}
